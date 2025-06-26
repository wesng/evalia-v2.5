'use client';

import { CitationMetadata } from './CitationButton';

export interface ParsedMessage {
  content: string;
  citations: CitationMetadata[];
}

/**
 * Robust citation parser that handles various edge cases and formats
 * Replaces brittle regex approach with structured parsing
 */
export class RobustCitationParser {
  /**
   * Parse message content and extract citations using multiple strategies
   */
  static parseMessage(content: string): ParsedMessage {
    // Strategy 1: JSON block citation format (primary)
    const jsonResult = this.parseJSONBlock(content);
    if (jsonResult.citations.length > 0) {
      return jsonResult;
    }

    // Strategy 2: Inline citation format fallback
    const inlineResult = this.parseInlineCitations(content);
    if (inlineResult.citations.length > 0) {
      return inlineResult;
    }

    // Strategy 3: No citations found
    return { content, citations: [] };
  }

  /**
   * Parse JSON block citations (CITATIONS: {...} or markdown code blocks)
   */
  private static parseJSONBlock(content: string): ParsedMessage {
    try {
      // Strategy 1: Handle markdown code blocks first (most specific)
      const markdownResult = this.parseMarkdownCitationBlock(content);
      if (markdownResult.citations.length > 0) {
        return markdownResult;
      }

      // Strategy 2: Handle direct JSON format
      const patterns = [
        /CITATIONS:\s*(\{[\s\S]*?\})/i,
        /Citations:\s*(\{[\s\S]*?\})/i,
        /SOURCES:\s*(\{[\s\S]*?\})/i,
        /Sources:\s*(\{[\s\S]*?\})/i
      ];

      for (const pattern of patterns) {
        const match = content.match(pattern);
        if (match) {
          return this.extractFromJSONMatch(content, match);
        }
      }

      // Strategy 3: Emergency cleanup - if we found any citation patterns but couldn't parse them
      return this.emergencyCleanupCitations(content);
    } catch (error) {
      console.warn('JSON citation parsing failed:', error);
      // Always clean up citation blocks even if parsing fails
      return this.emergencyCleanupCitations(content);
    }
  }

  /**
   * Parse markdown code block citation format
   */
  private static parseMarkdownCitationBlock(content: string): ParsedMessage {
    try {
      // Look for CITATIONS: followed by markdown code block
      const codeBlockPattern = /CITATIONS:\s*```(?:json)?\s*([\s\S]*?)```/i;
      const match = content.match(codeBlockPattern);
      
      if (!match) {
        return { content, citations: [] };
      }

      // Extract just the JSON content from the code block
      const jsonContent = match[1].trim();
      
      // Try to parse as JSON
      const parsed = JSON.parse(jsonContent);
      
      // Handle different JSON structures
      let citations: CitationMetadata[] = [];
      
      if (parsed.citations && Array.isArray(parsed.citations)) {
        citations = parsed.citations;
      } else if (Array.isArray(parsed)) {
        citations = parsed;
      } else if (parsed.sources && Array.isArray(parsed.sources)) {
        citations = parsed.sources;
      }

      // Validate and normalize citations
      const validCitations = citations
        .filter(this.isValidCitation)
        .map(this.normalizeCitation);

      // Remove the entire citation block from content (including CITATIONS: label and code block)
      const cleanContent = content.replace(match[0], '').trim();

      // Log page number accuracy note for development
      if (validCitations.length > 0) {
        console.info('📄 Citation parsed successfully. Note: Page numbers may have slight inaccuracies - this is logged for future iteration.');
      }

      return { content: cleanContent, citations: validCitations };
    } catch (error) {
      console.warn('Failed to parse markdown citation block:', error);
      return { content, citations: [] };
    }
  }

  /**
   * Extract citations from a JSON match
   */
  private static extractFromJSONMatch(content: string, match: RegExpMatchArray): ParsedMessage {
    try {
      const jsonString = match[1];
      const parsed = JSON.parse(jsonString);
      
      // Handle different JSON structures
      let citations: CitationMetadata[] = [];
      
      if (parsed.citations && Array.isArray(parsed.citations)) {
        citations = parsed.citations;
      } else if (Array.isArray(parsed)) {
        citations = parsed;
      } else if (parsed.sources && Array.isArray(parsed.sources)) {
        citations = parsed.sources;
      }

      // Validate and normalize citations
      const validCitations = citations
        .filter(this.isValidCitation)
        .map(this.normalizeCitation);

      // Remove the citation block from content
      const cleanContent = content.replace(match[0], '').trim();

      return { content: cleanContent, citations: validCitations };
    } catch (error) {
      console.warn('Failed to parse citation JSON:', error);
      return { content, citations: [] };
    }
  }

  /**
   * Emergency cleanup when citation parsing fails
   * Aggressively removes any JSON-like citation blocks to prevent user exposure
   */
  private static emergencyCleanupCitations(content: string): ParsedMessage {
    let cleanedContent = content;
    
    // Remove various citation patterns that might be present
    const cleanupPatterns = [
      // Markdown code blocks (complete and incomplete)
      /CITATIONS?:\s*```(?:json)?\s*[\s\S]*?```/gi,
      /SOURCES?:\s*```(?:json)?\s*[\s\S]*?```/gi,
      // Incomplete markdown blocks (streaming protection)
      /CITATIONS?:\s*```(?:json)?\s*[\s\S]*$/gi,
      /SOURCES?:\s*```(?:json)?\s*[\s\S]*$/gi,
      // Direct JSON blocks (complete and incomplete)
      /CITATIONS?:\s*\{[\s\S]*?\}/gi,
      /SOURCES?:\s*\{[\s\S]*?\}/gi,
      // Incomplete JSON (streaming protection)
      /CITATIONS?:\s*\{[\s\S]*$/gi,
      /SOURCES?:\s*\{[\s\S]*$/gi,
      // Any standalone JSON arrays or objects that look like citations
      /\{\s*"citations"\s*:\s*\[[\s\S]*?\]\s*\}/gi,
      /\{\s*"sources"\s*:\s*\[[\s\S]*?\]\s*\}/gi,
      // Catch orphaned citation indicators at end of content
      /\s*CITATIONS?:\s*$/gi,
      /\s*SOURCES?:\s*$/gi
    ];

    for (const pattern of cleanupPatterns) {
      cleanedContent = cleanedContent.replace(pattern, '');
    }

    // Clean up excessive whitespace
    cleanedContent = cleanedContent.replace(/\n\s*\n\s*\n/g, '\n\n').trim();

    // Log emergency cleanup for debugging
    if (cleanedContent !== content) {
      console.warn('🧹 Emergency citation cleanup performed - prevented raw JSON exposure to user');
      console.debug('Original length:', content.length, 'Cleaned length:', cleanedContent.length);
    }

    return { content: cleanedContent, citations: [] };
  }

  /**
   * Parse inline citations when JSON format is not available
   */
  private static parseInlineCitations(content: string): ParsedMessage {
    const citations: CitationMetadata[] = [];
    const citationPattern = /\[(\d+)\]/g;
    let match;

    while ((match = citationPattern.exec(content)) !== null) {
      const id = match[1];
      
      // Create fallback citation
      citations.push({
        id,
        claim: `Reference ${id}`,
        pageNumber: parseInt(id, 10),
        textSnippet: `See page ${id} for details`,
        confidence: 'low' as const
      });
    }

    return { content, citations };
  }

  /**
   * Validate citation object structure
   */
  private static isValidCitation(citation: any): boolean {
    return (
      typeof citation === 'object' &&
      citation !== null &&
      typeof citation.id === 'string' &&
      typeof citation.pageNumber === 'number' &&
      citation.pageNumber > 0
    );
  }

  /**
   * Normalize citation to ensure consistent structure
   */
  private static normalizeCitation(citation: any): CitationMetadata {
    const normalizedPageNumber = Math.max(1, parseInt(citation.pageNumber, 10) || 1);
    
    // Log if original page number was problematic for debugging
    if (citation.pageNumber !== normalizedPageNumber) {
      console.debug(`📝 Page number normalized from ${citation.pageNumber} to ${normalizedPageNumber} for citation ${citation.id}`);
    }

    return {
      id: String(citation.id),
      claim: citation.claim || citation.text || `Citation ${citation.id}`,
      pageNumber: normalizedPageNumber,
      textSnippet: citation.textSnippet || citation.snippet || citation.text || '',
      confidence: ['high', 'medium', 'low'].includes(citation.confidence) 
        ? citation.confidence 
        : 'medium'
    };
  }

  /**
   * Render content with citation placeholders replaced by components
   */
  static renderWithCitations(
    content: string,
    citations: CitationMetadata[],
    renderCitation: (citation: CitationMetadata, key: string) => React.ReactNode
  ): React.ReactNode[] {
    if (citations.length === 0) {
      return [content];
    }

    const citationMap = new Map(citations.map(c => [c.id, c]));
    const parts: React.ReactNode[] = [];
    
    // More robust citation reference detection
    const citationRegex = /\[(\d+)\]/g;
    let lastIndex = 0;
    let match;
    let matchCount = 0;

    // Prevent infinite loops
    const maxMatches = 100;

    while ((match = citationRegex.exec(content)) !== null && matchCount < maxMatches) {
      matchCount++;
      const citationId = match[1];
      const citation = citationMap.get(citationId);
      
      if (citation) {
        // Add text before citation
        if (match.index > lastIndex) {
          const textBefore = content.slice(lastIndex, match.index);
          if (textBefore) {
            parts.push(textBefore);
          }
        }
        
        // Add citation component
        parts.push(renderCitation(citation, `citation-${citationId}-${match.index}`));
        
        lastIndex = match.index + match[0].length;
      }
    }
    
    // Add remaining text
    if (lastIndex < content.length) {
      const remainingText = content.slice(lastIndex);
      if (remainingText) {
        parts.push(remainingText);
      }
    }

    return parts.length > 0 ? parts : [content];
  }
} 