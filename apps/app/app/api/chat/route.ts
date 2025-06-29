import { openai } from '@ai-sdk/openai';
import { parsePDFWithFallback } from '@repo/ai';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { streamText } from 'ai';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { apiConfig } from '../config';
import {
  addCorrelationHeaders,
  createAuthErrorResponse,
  logAPIRequest,
  requireAuthentication,
} from '../lib/auth-utils';
import { getCachedDocumentContent } from '../lib/document-cache';
import {
  ErrorType,
  createErrorResponse,
  handleError,
} from '../lib/error-handling';
import {
  logSecurityValidation,
  validateTextContent,
} from '../lib/input-validation';
import {
  aiModelConfig,
  baseSystemPrompt,
  createDocumentChatPrompt,
} from '../prompts';

export const maxDuration = 30;

// Enterprise rate limiting - 20 requests per minute per IP
const chatRateLimiter = createRateLimiter({
  limiter: slidingWindow(20, '60 s'),
  prefix: 'chat-api',
});

// Enterprise-grade input validation schemas
const MessageSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1).max(10000),
});

const ChatRequestSchema = z.object({
  messages: z.array(MessageSchema).min(1, 'At least one message is required'),
  documentContext: z
    .object({
      documentId: z.string(),
      documentUrl: z.string().url(),
      fileName: z.string(),
      // The client doesn't send these, so they are not needed here.
      // The authoritative source is the cached document record.
      // pages: z.number(),
      // characters: z.number(),
    })
    .optional(),
});

// Content filtering for enterprise compliance
const isInappropriateContent = (content: string): boolean => {
  const inappropriatePatterns = [
    /hack/i,
    /attack/i,
    /exploit/i,
    /bypass/i,
    /penetrate/i,
    /illegal/i,
    /fraud/i,
    /scam/i,
    /unauthorized/i,
    /harmful content/i,
    /inappropriate/i,
    /malicious/i,
  ];

  return inappropriatePatterns.some((pattern) => pattern.test(content));
};

export async function POST(req: NextRequest) {
  // 1. CRITICAL: Authenticate user and extract context
  const authResult = await requireAuthentication(req, {
    requireOrganization: true,
    logSecurityEvents: true,
  });

  if (!authResult.success) {
    return createAuthErrorResponse(
      (authResult as any).error,
      (authResult as any).status
    );
  }

  const authContext = authResult.context;

  try {
    // Log API request for audit trail
    logAPIRequest(authContext, '/api/chat');

    // Get client IP for rate limiting
    const forwarded = req.headers.get('x-forwarded-for');
    const clientIp = forwarded
      ? forwarded.split(',')[0]
      : req.headers.get('x-real-ip') || authContext.user.id;

    // Enterprise rate limiting check
    if (apiConfig.enableRateLimiting) {
      const rateLimitResult = await chatRateLimiter.limit(clientIp);
      if (!rateLimitResult.success) {
        return createErrorResponse(
          ErrorType.RATE_LIMIT_ERROR,
          'Rate limit exceeded. Please wait before making another request.',
          {
            correlationId: authContext.correlationId,
            headers: {
              'X-Request-ID': authContext.requestId,
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil(
                (rateLimitResult.reset - Date.now()) / 1000
              ).toString(),
            },
          }
        );
      }
    }

    // Parse and validate request body
    const body = await req.json();
    const validatedInput = ChatRequestSchema.parse(body);

    const { messages, documentContext } = validatedInput;

    // SECURITY: Validate message content
    const userMessages = messages.filter((m) => m.role === 'user');
    for (const message of userMessages) {
      // Validate content length and safety
      const contentValidation = validateTextContent(message.content, 10000);
      if (!contentValidation.success) {
        logSecurityValidation('text_content', contentValidation, authContext, {
          messageRole: message.role,
          endpoint: '/api/chat',
        });

        return createErrorResponse(
          ErrorType.VALIDATION_ERROR,
          `Invalid message content: ${contentValidation.error}`,
          {
            correlationId: authContext.correlationId,
            field: 'messages.content',
            headers: { 'X-Request-ID': authContext.requestId },
          }
        );
      }

      // Check for inappropriate content patterns
      if (isInappropriateContent(message.content)) {
        logSecurityValidation(
          'text_content',
          {
            success: false,
            error: 'Inappropriate content detected',
            securityRisk: 'high',
          },
          authContext,
          {
            messageRole: message.role,
            endpoint: '/api/chat',
          }
        );

        return createErrorResponse(
          ErrorType.VALIDATION_ERROR,
          'Request contains inappropriate content. Please ensure your message complies with our usage policies.',
          {
            correlationId: authContext.correlationId,
            field: 'messages.content',
            headers: { 'X-Request-ID': authContext.requestId },
          }
        );
      }
    }

    let systemPrompt = baseSystemPrompt;

    // If document context is provided, enhance the system prompt
    if (documentContext) {
      const { documentId, documentUrl, fileName } = documentContext;

      try {
        // PERFORMANCE FIX: Use cached content instead of expensive re-parsing
        const cachedDoc = await getCachedDocumentContent(
          documentId,
          authContext
        );

        if (cachedDoc) {
          systemPrompt = createDocumentChatPrompt({
            fileName: cachedDoc.fileName,
            pages: cachedDoc.pages,
            characters: cachedDoc.characters,
            documentText: cachedDoc.parsedText, // Use cached parsed text!
          });
        } else {
          // Fallback: Parse document content from the stored URL
          const pdfResult = await parsePDFWithFallback(documentUrl);

          // Note: The page/character count from the original context might be stale
          // if the document was updated. We use what we can.
          systemPrompt = createDocumentChatPrompt({
            fileName: fileName,
            pages: pdfResult.pages, // Use fresh data from parse
            characters: pdfResult.text.length, // Use fresh data from parse
            documentText: pdfResult.text,
          });
        }
      } catch (_error) {
        // Continue with regular chat if document loading fails
      }
    }

    const result = await streamText({
      model: openai(aiModelConfig.model),
      messages: [
        { role: 'system', content: systemPrompt } as const,
        ...messages,
      ] as any,
      temperature: aiModelConfig.temperature,
      maxTokens: documentContext
        ? aiModelConfig.maxTokens.documentAnalysis
        : aiModelConfig.maxTokens.general,
    });

    const response = result.toDataStreamResponse({
      headers: {
        'X-Correlation-ID': authContext.correlationId,
        'X-Request-ID': authContext.requestId,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });

    return response;
  } catch (error) {
    // Handle validation errors specifically
    if (error instanceof z.ZodError) {
      const fieldErrors = error.errors
        .map((e) => `${e.path.join('.')}: ${e.message}`)
        .join(', ');
      return handleError(error, authContext, '/api/chat', {
        type: ErrorType.VALIDATION_ERROR,
        message: `Invalid request format: ${fieldErrors}`,
      });
    }

    // Use standardized error handling for all other errors
    return handleError(error, authContext, '/api/chat');
  }
}
