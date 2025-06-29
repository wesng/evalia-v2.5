/**
 * Test Citation Extraction Endpoint
 * Non-streaming endpoint for testing and validating citation functionality
 */

import { openai } from '@ai-sdk/openai';
import { parsePDFWithFallback } from '@repo/ai';
import { generateText } from 'ai';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  addCorrelationHeaders,
  createAuthErrorResponse,
  logAPIRequest,
  requireAuthentication,
} from '../../lib/auth-utils';
import {
  createFallbackCitations,
  extractCitationsFromResponse,
  logCitationMetrics,
  validateCitations,
} from '../../lib/citation-utils';
import { getCachedDocumentContent } from '../../lib/document-cache';
import {
  ErrorType,
  createErrorResponse,
  handleError,
} from '../../lib/error-handling';
import { aiModelConfig, createDocumentChatPrompt } from '../../prompts';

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
    return createAuthErrorResponse(
      (authResult as any).error,
      (authResult as any).status
    );
  }

  const authContext = authResult.context;

  try {
    logAPIRequest(authContext, '/api/chat/test-citations');

    // Parse and validate request
    const body = await req.json();
    const { message, documentId, documentUrl, fileName } =
      TestCitationRequestSchema.parse(body);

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
    } else {
      // Fallback: parse document
      const pdfResult = await parsePDFWithFallback(documentUrl);
      documentText = pdfResult.text;
      pageContents = pdfResult.pageContents || [];
    }

    if (pageContents.length === 0) {
      return createErrorResponse(
        ErrorType.FILE_PROCESSING_ERROR,
        'Document does not have page-level content for citation validation',
        {
          correlationId: authContext.correlationId,
          headers: { 'X-Request-ID': authContext.requestId },
        }
      );
    }

    // Create system prompt with citation instructions
    const systemPrompt = createDocumentChatPrompt({
      fileName,
      pages: pageContents.length,
      characters: documentText.length,
      documentText,
    });

    const result = await generateText({
      model: openai(aiModelConfig.model),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message },
      ],
      temperature: aiModelConfig.temperature,
      maxTokens: aiModelConfig.maxTokens.documentAnalysis,
    });

    const responseText = result.text;

    // Extract citations from response
    const citationResponse = extractCitationsFromResponse(responseText);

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
    }

    // Log metrics for analysis
    logCitationMetrics(validationResult, authContext, {
      documentId,
      fileName,
      messageLength: message.length,
      responseLength: responseText.length,
      fallbackUsed: fallbackCitations.length > 0,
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
        accuracy: validationResult.accuracy,
      },
      document: {
        fileName,
        pages: pageContents.length,
        characters: documentText.length,
      },
      metrics: {
        citationCount: citationResponse.citations.length,
        validCount: validationResult.validCitations.length,
        invalidCount: validationResult.invalidCitations.length,
        accuracy: validationResult.accuracy,
        timestamp: new Date().toISOString(),
      },
    };

    const response = Response.json(testResults);
    return addCorrelationHeaders(
      response,
      authContext.correlationId,
      authContext.requestId
    );
  } catch (error) {
    return handleError(error, authContext, '/api/chat/test-citations');
  }
}
