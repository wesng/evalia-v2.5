/**
 * Test Citation Extraction Endpoint
 * Non-streaming endpoint for testing and validating citation functionality
 */

import { openai } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { parsePDFWithFallback } from '@repo/ai';
import { NextRequest } from 'next/server';
import { createDocumentChatPrompt, aiModelConfig } from '../../prompts';
import { 
  requireAuthentication, 
  createAuthErrorResponse, 
  addCorrelationHeaders, 
  logAPIRequest 
} from '../../lib/auth-utils';
import { getCachedDocumentContent } from '../../lib/document-cache';
import {
  extractCitationsFromResponse,
  validateCitations,
  createFallbackCitations,
  logCitationMetrics
} from '../../lib/citation-utils';
import { 
  handleError, 
  ErrorType, 
  createErrorResponse 
} from '../../lib/error-handling';
import { z } from 'zod';

export const maxDuration = 30;

// Test request schema
const TestCitationRequestSchema = z.object({
  message: z.string().min(1).max(1000),
  documentId: z.string().min(1),
  documentUrl: z.string().url(),
  fileName: z.string().min(1),
});

export async function POST(req: NextRequest) {
  // Authenticate user
  const authResult = await requireAuthentication(req, {
    requireOrganization: true,
    logSecurityEvents: true,
  });

  if (!authResult.success) {
    return createAuthErrorResponse((authResult as any).error, (authResult as any).status);
  }

  const authContext = authResult.context;

  try {
    logAPIRequest(authContext, '/api/chat/test-citations');

    // Parse and validate request
    const body = await req.json();
    const { message, documentId, documentUrl, fileName } = TestCitationRequestSchema.parse(body);

    console.log('[Citation Test] Processing test request', {
      correlationId: authContext.correlationId,
      documentId,
      fileName,
      message: message.substring(0, 100) + '...'
    });

    // Get document content (with page breakdown)
    let documentText = '';
    let pageContents: Array<{ pageNumber: number; text: string }> = [];
    
    const cachedDoc = await getCachedDocumentContent(documentId, authContext);
    
    if (cachedDoc) {
      documentText = cachedDoc.parsedText;
      
      // For testing, we need to recreate page breakdown
      // In production, this should be stored in cache
      const pdfResult = await parsePDFWithFallback(documentUrl);
      pageContents = pdfResult.pageContents || [];
      
      console.log('[Citation Test] Using cached document', {
        correlationId: authContext.correlationId,
        pages: pageContents.length,
        characters: documentText.length
      });
    } else {
      // Fallback: parse document
      const pdfResult = await parsePDFWithFallback(documentUrl);
      documentText = pdfResult.text;
      pageContents = pdfResult.pageContents || [];
      
      console.log('[Citation Test] Parsed document on-demand', {
        correlationId: authContext.correlationId,
        pages: pageContents.length,
        characters: documentText.length
      });
    }

    if (pageContents.length === 0) {
      return createErrorResponse(
        ErrorType.FILE_PROCESSING_ERROR,
        'Document does not have page-level content for citation validation',
        {
          correlationId: authContext.correlationId,
          headers: { 'X-Request-ID': authContext.requestId }
        }
      );
    }

    // Create system prompt with citation instructions
    const systemPrompt = createDocumentChatPrompt({
      fileName,
      pages: pageContents.length,
      characters: documentText.length,
      documentText
    });

    // Generate AI response (non-streaming for citation processing)
    console.log('[Citation Test] Generating AI response', {
      correlationId: authContext.correlationId,
      promptLength: systemPrompt.length
    });

    const result = await generateText({
      model: openai(aiModelConfig.model),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message }
      ],
      temperature: aiModelConfig.temperature,
      maxTokens: aiModelConfig.maxTokens.documentAnalysis,
    });

    const responseText = result.text;
    
    console.log('[Citation Test] AI response generated', {
      correlationId: authContext.correlationId,
      responseLength: responseText.length
    });

    // Extract citations from response
    const citationResponse = extractCitationsFromResponse(responseText);
    
    console.log('[Citation Test] Citations extracted', {
      correlationId: authContext.correlationId,
      citationCount: citationResponse.citations.length
    });

    // Validate citations against document content
    const validationResult = validateCitations(
      citationResponse.citations,
      pageContents,
      authContext
    );

    // Create fallback citations if structured extraction failed
    let fallbackCitations: any[] = [];
    if (citationResponse.citations.length === 0) {
      fallbackCitations = createFallbackCitations(responseText, pageContents);
      
      console.log('[Citation Test] Created fallback citations', {
        correlationId: authContext.correlationId,
        fallbackCount: fallbackCitations.length
      });
    }

    // Log metrics for analysis
    logCitationMetrics(validationResult, authContext, {
      documentId,
      fileName,
      messageLength: message.length,
      responseLength: responseText.length,
      fallbackUsed: fallbackCitations.length > 0
    });

    // Prepare test results
    const testResults = {
      success: true,
      message: citationResponse.content,
      citations: {
        extracted: citationResponse.citations,
        validated: validationResult.validCitations,
        invalid: validationResult.invalidCitations,
        fallback: fallbackCitations,
        accuracy: validationResult.accuracy
      },
      document: {
        fileName,
        pages: pageContents.length,
        characters: documentText.length
      },
      metrics: {
        citationCount: citationResponse.citations.length,
        validCount: validationResult.validCitations.length,
        invalidCount: validationResult.invalidCitations.length,
        accuracy: validationResult.accuracy,
        timestamp: new Date().toISOString()
      }
    };

    console.log('[Citation Test] Test completed successfully', {
      correlationId: authContext.correlationId,
      accuracy: validationResult.accuracy,
      citationCount: citationResponse.citations.length
    });

    const response = Response.json(testResults);
    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);

  } catch (error) {
    console.error('[Citation Test] Test failed', error, {
      correlationId: authContext.correlationId
    });

    return handleError(error, authContext, '/api/chat/test-citations');
  }
} 