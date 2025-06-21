import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { storage } from '@repo/storage';
import { parsePDFWithFallback } from '@repo/ai';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { z } from 'zod';
import { apiConfig } from '../config';
import { baseSystemPrompt, createDocumentChatPrompt, aiModelConfig } from '../prompts';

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
  documentId: z.string().optional(),
  documentContext: z.object({
    fileName: z.string(),
    pages: z.number(),
    characters: z.number(),
  }).optional(),
  documentUrl: z.string().url().optional(),
});

// Content filtering for enterprise compliance
const isInappropriateContent = (content: string): boolean => {
  const inappropriatePatterns = [
    /hack/i, /attack/i, /exploit/i, /bypass/i, /penetrate/i,
    /illegal/i, /fraud/i, /scam/i, /unauthorized/i,
    /harmful content/i, /inappropriate/i, /malicious/i
  ];
  
  return inappropriatePatterns.some(pattern => pattern.test(content));
};

export async function POST(req: Request) {
  try {
    // Get client IP for rate limiting
    const forwarded = req.headers.get('x-forwarded-for');
    const clientIp = forwarded ? forwarded.split(',')[0] : req.headers.get('x-real-ip') || 'unknown';
    
    // Enterprise rate limiting check
    if (apiConfig.enableRateLimiting) {
      const rateLimitResult = await chatRateLimiter.limit(clientIp);
      if (!rateLimitResult.success) {
        return new Response(
          JSON.stringify({ 
            error: 'Rate limit exceeded. Please wait before making another request.',
            type: 'rate_limit_exceeded',
            resetTime: new Date(rateLimitResult.reset).toISOString()
          }),
          { 
            status: 429,
            headers: { 
              'Content-Type': 'application/json',
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString()
            }
          }
        );
      }
    }
    
    // Parse and validate request body
    const body = await req.json();
    const validatedInput = ChatRequestSchema.parse(body);
    
    const { messages, documentId, documentContext, documentUrl } = validatedInput;

    // Check for inappropriate content
    const userMessages = messages.filter(m => m.role === 'user');
    for (const message of userMessages) {
      if (isInappropriateContent(message.content)) {
        return new Response(
          JSON.stringify({ 
            error: 'Request contains inappropriate content. Please ensure your message complies with our usage policies.' 
          }),
          { 
            status: 400,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }
    }

    console.log('[AI Chat] Processing chat request with', messages.length, 'messages');
    
    let systemPrompt = baseSystemPrompt;
    
    // If document context is provided, enhance the system prompt
    if (documentId && documentContext && documentUrl) {
      console.log('[AI Chat] Using document context for:', documentContext.fileName);
      
      try {
        // Parse document content from the stored URL
        const pdfResult = await parsePDFWithFallback(documentUrl);
        
        systemPrompt = createDocumentChatPrompt({
          fileName: documentContext.fileName,
          pages: documentContext.pages,
          characters: documentContext.characters,
          documentText: pdfResult.text,
        });
      } catch (error) {
        console.error('[AI Chat] Failed to load document context:', error);
        // Continue with regular chat if document loading fails
      }
    }

    const result = await streamText({
      model: openai(aiModelConfig.model),
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      temperature: aiModelConfig.temperature,
      maxTokens: documentId ? aiModelConfig.maxTokens.documentAnalysis : aiModelConfig.maxTokens.general,
    });

    return result.toDataStreamResponse();
  } catch (error) {
    console.error('[AI Chat] Request processing failed:', error);
    
    // Handle validation errors specifically
    if (error instanceof z.ZodError) {
      const fieldErrors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return new Response(
        JSON.stringify({ 
          error: `Invalid request format: ${fieldErrors}`,
          type: 'validation_error'
        }),
        { 
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    
    // Handle AI service errors
    if (error instanceof Error && (
      error.message.includes('openai') || 
      error.message.includes('AI service') ||
      error.message.includes('temporarily unavailable')
    )) {
      return new Response(
        JSON.stringify({ 
          error: 'AI analysis service is temporarily unavailable. Please try again later.',
          type: 'service_unavailable'
        }),
        { 
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    return new Response(
      JSON.stringify({ 
        error: `Chat processing failed: ${errorMessage}`,
        type: 'internal_error'
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
} 