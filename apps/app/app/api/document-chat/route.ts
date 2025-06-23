import { openai } from '@ai-sdk/openai';
import { streamText } from 'ai';
import { parsePDFWithFallback } from '@repo/ai';
import { storage } from '@repo/storage';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import { apiConfig } from '../config';
import { createDocumentAnalysisPrompt, aiModelConfig } from '../prompts';
import { 
  requireAuthentication, 
  createAuthErrorResponse, 
  addCorrelationHeaders, 
  logAPIRequest 
} from '../lib/auth-utils';
import { createErrorResponse, handleError, ErrorType } from '../lib/error-handling';
import { cacheDocumentContent } from '../lib/document-cache';
import { 
  validateFile, 
  validateTextContent, 
  logSecurityValidation,
  sanitizeFilename,
  createSecureStoragePath 
} from '../lib/input-validation';

export const maxDuration = 60; // Extended timeout for PDF processing + AI

// Enterprise rate limiting - 10 requests per minute for document processing
const documentChatRateLimiter = createRateLimiter({
  limiter: slidingWindow(10, '60 s'),
  prefix: 'document-chat-api',
});

export async function POST(request: NextRequest) {
  // 1. CRITICAL: Authenticate user and extract context
  const authResult = await requireAuthentication(request, {
    requireOrganization: true,
    logSecurityEvents: true,
  });

  if (!authResult.success) {
    return createAuthErrorResponse((authResult as any).error, (authResult as any).status);
  }

  const authContext = authResult.context;

  try {
    // Log API request for audit trail
    logAPIRequest(authContext, '/api/document-chat');

    // Enterprise rate limiting check  
    if (apiConfig.enableRateLimiting) {
      const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || authContext.user.id;
      const rateLimitResult = await documentChatRateLimiter.limit(clientIp);
      
      if (!rateLimitResult.success) {
        console.warn('[Document Chat] Rate limit exceeded', {
          clientIp,
          userId: authContext.user.id,
          organizationId: authContext.orgId,
          timestamp: new Date().toISOString(),
        });
        
        return createErrorResponse(
          ErrorType.RATE_LIMIT_ERROR,
          'Rate limit exceeded. Please wait before processing another document.',
          {
            correlationId: authContext.correlationId,
            headers: {
              'X-Request-ID': authContext.requestId,
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil((rateLimitResult.reset - Date.now()) / 1000).toString(),
            },
          }
        );
      }
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const userQuery = (formData.get('query') as string) || '';
    const conversationHistory = (formData.get('messages') as string) || '[]';
    const documentId = formData.get('documentId') as string | null;

    // SECURITY: Validate file upload
    if (!file) {
      return createErrorResponse(
        ErrorType.VALIDATION_ERROR,
        'No file provided for upload',
        {
          correlationId: authContext.correlationId,
          headers: {
            'X-Request-ID': authContext.requestId,
          }
        }
      );
    }

    // SECURITY: Comprehensive file validation
    const fileValidation = validateFile(file);
    if (!fileValidation.success) {
      logSecurityValidation('file_upload', fileValidation, authContext, {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
      });
      
      return createErrorResponse(
        ErrorType.VALIDATION_ERROR,
        fileValidation.error,
        {
          correlationId: authContext.correlationId,
          headers: {
            'X-Request-ID': authContext.requestId,
          }
        }
      );
    }

    // SECURITY: Validate query text content if provided
    if (userQuery.trim()) {
      const queryValidation = validateTextContent(userQuery, 2000); // 2KB limit for queries
      if (!queryValidation.success) {
        logSecurityValidation('text_content', queryValidation, authContext, {
          queryLength: userQuery.length,
        });
        
        return createErrorResponse(
          ErrorType.VALIDATION_ERROR,
          `Invalid query: ${queryValidation.error}`,
          {
            correlationId: authContext.correlationId,
            headers: {
              'X-Request-ID': authContext.requestId,
            }
          }
        );
      }
    }

    console.log(`[Document Chat] Processing PDF: ${file.name}${userQuery ? ` with query: "${userQuery}"` : ' (upload only)'}`, {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
    });

    // 1. Upload document for processing with secure path
    const newDocumentId = documentId || randomUUID();
    const securePath = createSecureStoragePath(authContext, 'documents', file.name);
    const { url: documentUrl } = await storage.upload(file, securePath);
    console.log('[Document Chat] Document uploaded to:', documentUrl, {
      correlationId: authContext.correlationId,
      documentId: newDocumentId,
    });

    // 2. Parse PDF using existing battle-tested parser
    const pdfResult = await parsePDFWithFallback(documentUrl);
    console.log(`[Document Chat] PDF parsed. Source: ${pdfResult.source}, Characters: ${pdfResult.text.length}`);

    // 3. Check for parsing failures
    if (pdfResult.source === 'fallback') {
      return createErrorResponse(
        ErrorType.FILE_PROCESSING_ERROR,
        `PDF parsing failed: ${pdfResult.text}`,
        {
          correlationId: authContext.correlationId,
          headers: {
            'X-Request-ID': authContext.requestId,
          }
        }
      );
    }

    // 4. Cache the parsed document content to eliminate re-processing
    await cacheDocumentContent(
      {
        documentId: newDocumentId,
        fileName: file.name,
        documentUrl,
        parsedText: pdfResult.text,
        pages: pdfResult.pages,
        characters: pdfResult.text.length,
        parseSource: pdfResult.source,
      },
      authContext
    );

    // 5. If no query provided, just return metadata (upload-only mode)
    if (!userQuery || !userQuery.trim()) {
      const response = new Response(JSON.stringify({
        success: true,
        message: 'Document uploaded successfully. You can now ask questions about it.'
      }), {
        headers: {
          'Content-Type': 'application/json',
          'X-Document-Id': newDocumentId,
          'X-Document-Pages': pdfResult.pages.toString(),
          'X-Document-Characters': pdfResult.text.length.toString(),
          'X-Document-Url': documentUrl,
        }
      });
      return response;
    }

    // 6. Prepare conversation context
    const previousMessages = JSON.parse(conversationHistory);
    
    // 7. Build enhanced prompt with document context
    const systemPrompt = createDocumentAnalysisPrompt({
      fileName: file.name,
      pages: pdfResult.pages,
      characters: pdfResult.text.length,
      documentText: pdfResult.text,
      userQuery,
    });

    // 8. Build message array for AI
    const messages = [
      { role: 'system', content: systemPrompt },
      ...previousMessages,
      { role: 'user', content: userQuery }
    ];

    console.log('[Document Chat] Sending to AI with', messages.length, 'messages');

    // 9. Stream response using AI SDK
    const result = streamText({
      model: openai(aiModelConfig.model),
      messages,
      temperature: aiModelConfig.temperature,
      maxTokens: aiModelConfig.maxTokens.documentAnalysis,
    });

    const response = result.toDataStreamResponse();
    
    // Add custom headers for document metadata
    response.headers.set('X-Document-Id', newDocumentId);
    response.headers.set('X-Document-Pages', pdfResult.pages.toString());
    response.headers.set('X-Document-Characters', pdfResult.text.length.toString());
    response.headers.set('X-Document-Url', documentUrl);
    
    // Add correlation headers for request tracing
    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);

  } catch (error) {
    // Use standardized error handling
    return handleError(error, authContext, '/api/document-chat');
  }
} 