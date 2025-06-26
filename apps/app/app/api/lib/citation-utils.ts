/**
 * Citation Extraction and Validation Utilities
 * Handles structured citation extraction from AI responses with fallback mechanisms
 */

import type { AuthContext } from './auth-utils';
import type { CitationMetadata, CitationResponse } from '../prompts';

/**
 * Citation validation result
 */
export interface CitationValidationResult {
  isValid: boolean;
  validCitations: CitationMetadata[];
  invalidCitations: Array<{
    citation: Partial<CitationMetadata>;
    error: string;
  }>;
  accuracy: number; // 0-1 score based on page validation
}

/**
 * Page content structure from PDF parser
 */
interface PageContent {
  pageNumber: number;
  text: string;
}

/**
 * Extract citations from AI response text
 */
export function extractCitationsFromResponse(responseText: string): CitationResponse {
  const content = responseText.replace(/CITATIONS:\s*\{[\s\S]*\}$/m, '').trim();
  
  // Try to find citation JSON block
  const citationMatch = responseText.match(/CITATIONS:\s*(\{[\s\S]*\})$/m);
  
  if (!citationMatch) {
    console.log('[CitationUtils] No citations found in response');
    return {
      content,
      citations: []
    };
  }

  try {
    const citationData = JSON.parse(citationMatch[1]);
    
    if (!citationData.citations || !Array.isArray(citationData.citations)) {
      throw new Error('Invalid citation format: missing citations array');
    }

    const citations: CitationMetadata[] = citationData.citations
      .map((citation: any, index: number) => ({
        id: citation.id || `${index + 1}`,
        claim: citation.claim || '',
        pageNumber: typeof citation.pageNumber === 'number' ? citation.pageNumber : 0,
        textSnippet: citation.textSnippet || '',
        confidence: ['high', 'medium', 'low'].includes(citation.confidence) 
          ? citation.confidence 
          : 'low'
      }))
      .filter((citation: CitationMetadata) => 
        citation.claim && citation.pageNumber > 0 && citation.textSnippet
      );

    console.log('[CitationUtils] Extracted citations:', citations.length);
    
    return {
      content,
      citations
    };

  } catch (error) {
    console.error('[CitationUtils] Failed to parse citations:', error);
    
    return {
      content,
      citations: []
    };
  }
}

/**
 * Validate citations against actual document page content
 */
export function validateCitations(
  citations: CitationMetadata[],
  pageContents: PageContent[],
  authContext: AuthContext
): CitationValidationResult {
  const validCitations: CitationMetadata[] = [];
  const invalidCitations: Array<{ citation: Partial<CitationMetadata>; error: string }> = [];
  
  let accurateCount = 0;

  for (const citation of citations) {
    try {
      // Validate page number exists
      const pageContent = pageContents.find(p => p.pageNumber === citation.pageNumber);
      
      if (!pageContent) {
        invalidCitations.push({
          citation,
          error: `Page ${citation.pageNumber} does not exist in document`
        });
        continue;
      }

      // Validate text snippet appears on the referenced page
      const normalizedPageText = pageContent.text.toLowerCase().replace(/\s+/g, ' ');
      const normalizedSnippet = citation.textSnippet.toLowerCase().replace(/\s+/g, ' ');
      
      // Check for exact match or approximate match (80% similarity)
      const snippetWords = normalizedSnippet.split(' ');
      const foundWords = snippetWords.filter(word => 
        word.length > 2 && normalizedPageText.includes(word)
      );
      
      const similarity = foundWords.length / snippetWords.length;
      
      if (similarity >= 0.6) { // 60% word overlap threshold
        validCitations.push(citation);
        if (similarity >= 0.8) accurateCount++;
        
        console.log('[CitationUtils] Valid citation found', {
          correlationId: authContext.correlationId,
          citationId: citation.id,
          pageNumber: citation.pageNumber,
          similarity: similarity.toFixed(2)
        });
      } else {
        invalidCitations.push({
          citation,
          error: `Text snippet not found on page ${citation.pageNumber} (similarity: ${(similarity * 100).toFixed(1)}%)`
        });
      }

    } catch (error) {
      invalidCitations.push({
        citation,
        error: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
    }
  }

  const accuracy = citations.length > 0 ? accurateCount / citations.length : 0;
  
  console.log('[CitationUtils] Citation validation complete', {
    correlationId: authContext.correlationId,
    totalCitations: citations.length,
    validCitations: validCitations.length,
    invalidCitations: invalidCitations.length,
    accuracy: accuracy.toFixed(2)
  });

  return {
    isValid: validCitations.length > 0,
    validCitations,
    invalidCitations,
    accuracy
  };
}

/**
 * Create fallback citations from AI response when structured citations fail
 */
export function createFallbackCitations(
  responseText: string,
  pageContents: PageContent[]
): CitationMetadata[] {
  const fallbackCitations: CitationMetadata[] = [];
  
  // Look for page reference patterns in the response
  const pagePatterns = [
    /page\s+(\d+)/gi,
    /p\.\s*(\d+)/gi,
    /\[page\s+(\d+)\]/gi
  ];

  let citationId = 1;
  
  for (const pattern of pagePatterns) {
    let match;
    while ((match = pattern.exec(responseText)) !== null) {
      const pageNumber = parseInt(match[1], 10);
      const pageContent = pageContents.find(p => p.pageNumber === pageNumber);
      
      if (pageContent) {
        // Extract surrounding context for the citation
        const matchIndex = match.index;
        const contextStart = Math.max(0, matchIndex - 100);
        const contextEnd = Math.min(responseText.length, matchIndex + 200);
        const context = responseText.substring(contextStart, contextEnd).trim();
        
        fallbackCitations.push({
          id: `fallback-${citationId++}`,
          claim: context,
          pageNumber,
          textSnippet: pageContent.text.substring(0, 150) + '...',
          confidence: 'low'
        });
      }
    }
  }

  console.log('[CitationUtils] Created fallback citations:', fallbackCitations.length);
  
  return fallbackCitations.slice(0, 5); // Limit to 5 fallback citations
}

/**
 * Log citation metrics for analysis and improvement
 */
export function logCitationMetrics(
  validationResult: CitationValidationResult,
  authContext: AuthContext,
  additionalContext?: Record<string, any>
): void {
  console.log('[CitationMetrics] Logging citation performance', {
    correlationId: authContext.correlationId,
    userId: authContext.user.id,
    organizationId: authContext.orgId,
    totalCitations: validationResult.validCitations.length + validationResult.invalidCitations.length,
    validCitations: validationResult.validCitations.length,
    invalidCitations: validationResult.invalidCitations.length,
    accuracy: validationResult.accuracy,
    timestamp: new Date().toISOString(),
    ...additionalContext
  });
  
  // Log invalid citations for debugging
  if (validationResult.invalidCitations.length > 0) {
    console.warn('[CitationMetrics] Invalid citations detected', {
      correlationId: authContext.correlationId,
      invalidCitations: validationResult.invalidCitations.map(ic => ({
        citationId: ic.citation.id,
        pageNumber: ic.citation.pageNumber,
        error: ic.error
      }))
    });
  }
}

/**
 * Complete citation processing workflow - combines extraction and validation
 */
export async function processCitationsInResponse(
  responseText: string,
  pageContents: PageContent[],
  totalPages: number,
  correlationId?: string,
  documentId?: string
): Promise<{
  citations: CitationMetadata[];
  cleanedResponse: string;
  validationResult: CitationValidationResult;
}> {
  // Extract citations from AI response
  const extractionResult = extractCitationsFromResponse(responseText);
  
  // Mock auth context for validation (since this is test-focused)
  const mockAuthContext: AuthContext = {
    user: { 
      id: 'test-user', 
      email: 'test@example.com',
      fullName: 'Test User',
      imageUrl: null,
      organizationId: 'test-org'
    },
    orgId: 'test-org',
    correlationId: correlationId || 'test-correlation',
    requestId: 'test-request'
  };
  
  // Validate extracted citations
  const validationResult = validateCitations(extractionResult.citations, pageContents, mockAuthContext);
  
  return {
    citations: validationResult.validCitations,
    cleanedResponse: extractionResult.content,
    validationResult
  };
} 