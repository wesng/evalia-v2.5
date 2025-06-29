'use client';

import type { CitationMetadata } from './CitationButton';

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
    const jsonResult = RobustCitationParser.parseJSONBlock(content);
    if (jsonResult.citations.length > 0 || jsonResult.content !== content) {
      // Either we found valid citations OR we at least cleaned something – return early.
      return jsonResult;
    }

    // Strategy 2: Inline citation format fallback
    const inlineResult = RobustCitationParser.parseInlineCitations(content);
    if (inlineResult.citations.length > 0) {
      return inlineResult;
    }

    // Strategy 3: Nothing detected – return original
    return { content, citations: [] };
  }

  /**
   * Parse JSON block citations (CITATIONS: {...} or markdown code blocks)
   */
  private static parseJSONBlock(content: string): ParsedMessage {
    // 1. Markdown code block handling (most specific)
    const markdownOutcome = RobustCitationParser.parseMarkdownCitationBlock(content);
    if (markdownOutcome.citations.length > 0 || markdownOutcome.content !== content) {
      // Either parsed citations or at least removed a malformed block
      return markdownOutcome;
    }

    // 2. Direct JSON formats - use more sophisticated matching
    const labelPatterns = [
      /CITATIONS:\s*/i,
      /Citations:\s*/i,
      /SOURCES:\s*/i,
      /Sources:\s*/i,
    ];

    for (const labelPattern of labelPatterns) {
      const labelMatch = content.match(labelPattern);
      if (!labelMatch) continue;

      // Find the complete JSON object after the label
      const startIndex = labelMatch.index! + labelMatch[0].length;
      const jsonMatch = RobustCitationParser.extractBalancedJSON(content, startIndex);
      
      if (jsonMatch) {
        const fullMatch = content.substring(labelMatch.index!, jsonMatch.endIndex);
        const jsonString = jsonMatch.json;
        
        try {
          const parsed = JSON.parse(jsonString);
          let citations: CitationMetadata[] = [];

          if (parsed.citations && Array.isArray(parsed.citations)) {
            citations = parsed.citations;
          } else if (Array.isArray(parsed)) {
            citations = parsed;
          } else if (parsed.sources && Array.isArray(parsed.sources)) {
            citations = parsed.sources;
          }

          const validCitations = citations
            .filter(RobustCitationParser.isValidCitation)
            .map(RobustCitationParser.normalizeCitation);

          const cleanContent = content.replace(fullMatch, '').trim();
          return { content: cleanContent, citations: validCitations };
        } catch (_error) {
          // Parsing failed – remove the problematic block
          const cleanContent = content.replace(fullMatch, '').trim();
          return { content: cleanContent, citations: [] };
        }
      }
    }

    // 3. No matches or all failed – perform aggressive cleanup to guarantee no leakage
    return RobustCitationParser.emergencyCleanupCitations(content);
  }

  /**
   * Extract balanced JSON from content starting at a given index
   */
  private static extractBalancedJSON(content: string, startIndex: number): { json: string; endIndex: number } | null {
    let braceCount = 0;
    let bracketCount = 0;
    let inString = false;
    let escapeNext = false;
    let jsonStart = -1;
    
    for (let i = startIndex; i < content.length; i++) {
      const char = content[i];
      
      if (escapeNext) {
        escapeNext = false;
        continue;
      }
      
      if (char === '\\') {
        escapeNext = true;
        continue;
      }
      
      if (char === '"') {
        inString = !inString;
        continue;
      }
      
      if (inString) continue;
      
      if (char === '{') {
        if (jsonStart === -1) jsonStart = i;
        braceCount++;
      } else if (char === '}') {
        braceCount--;
      } else if (char === '[') {
        if (jsonStart === -1) jsonStart = i;
        bracketCount++;
      } else if (char === ']') {
        bracketCount--;
      }
      
      // Found complete JSON object/array
      if (jsonStart !== -1 && braceCount === 0 && bracketCount === 0) {
        return {
          json: content.substring(jsonStart, i + 1),
          endIndex: i + 1
        };
      }
    }
    
    return null;
  }

  /**
   * Parse markdown code block citation format
   */
  private static parseMarkdownCitationBlock(content: string): ParsedMessage {
    // Look for CITATIONS: followed by markdown code block
    const codeBlockPattern = /CITATIONS?:\s*```(?:json)?\s*([\s\S]*?)```/i;
    const match = content.match(codeBlockPattern);

    if (!match) {
      return { content, citations: [] };
    }

    const jsonContent = match[1].trim();

    try {
      const parsed = JSON.parse(jsonContent);
      let citations: CitationMetadata[] = [];

      if (parsed.citations && Array.isArray(parsed.citations)) {
        citations = parsed.citations;
      } else if (Array.isArray(parsed)) {
        citations = parsed;
      } else if (parsed.sources && Array.isArray(parsed.sources)) {
        citations = parsed.sources;
      }

      const validCitations = citations
        .filter(RobustCitationParser.isValidCitation)
        .map(RobustCitationParser.normalizeCitation);

      const cleanContent = content.replace(match[0], '').trim();
      return { content: cleanContent, citations: validCitations };
    } catch (_error) {
      // Parsing failed – strip the offending block to ensure users never see it
      const cleanContent = content.replace(match[0], '').trim();
      return { content: cleanContent, citations: [] };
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
      // Malformed JSON starting with comma (from user's example)
      /,\s*\{[\s\S]*?\}\s*\]\s*\}/gi,
      // Orphaned JSON objects/arrays at line boundaries
      /^\s*[\{\[][\s\S]*?[\}\]]\s*$/gm,
      // Catch orphaned citation indicators at end of content
      /\s*CITATIONS?:\s*$/gi,
      /\s*SOURCES?:\s*$/gi,
    ];

    for (const pattern of cleanupPatterns) {
      cleanedContent = cleanedContent.replace(pattern, '');
    }

    // Final catch-all: remove any remaining JSON objects/arrays that might be citations
    cleanedContent = RobustCitationParser.removeOrphanedJSON(cleanedContent);

    // Clean up excessive whitespace
    cleanedContent = cleanedContent.replace(/\n\s*\n\s*\n/g, '\n\n').trim();

    return { content: cleanedContent, citations: [] };
  }

  /**
   * Remove any orphaned JSON objects or arrays that might be citations
   * Uses try-catch parsing to avoid false positives
   */
  private static removeOrphanedJSON(content: string): string {
    const lines = content.split('\n');
    const cleanedLines: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Check for JSON-like patterns: objects, arrays, or stray commas
      const isJsonStart = line.startsWith('{') || line.startsWith('[') || line.startsWith(',');
      const hasJsonIndicators = line.includes('"id"') || line.includes('"pageNumber"') || 
                                line.includes('"claim"') || line.includes('"confidence"') ||
                                line.includes('"textSnippet"') || line.includes('"citations"');
      
      if (!isJsonStart && !hasJsonIndicators) {
        cleanedLines.push(lines[i]);
        continue;
      }

      // Found potential JSON - try to determine its scope
      let potentialJson = '';
      let foundValidJson = false;
      let openBraces = 0;
      let openBrackets = 0;
      let startLine = i;
      
      // Accumulate lines to build complete JSON
      for (let j = i; j < lines.length; j++) {
        const currentLine = lines[j];
        potentialJson += (potentialJson ? '\n' : '') + currentLine;
        
        // Count braces and brackets to find JSON boundaries
        for (const char of currentLine) {
          if (char === '{') openBraces++;
          if (char === '}') openBraces--;
          if (char === '[') openBrackets++;
          if (char === ']') openBrackets--;
        }
        
        // Try parsing when we have balanced braces/brackets
        if (openBraces <= 0 && openBrackets <= 0 && potentialJson.trim()) {
          try {
            // Clean up the potential JSON (remove leading commas, etc.)
            let cleanJson = potentialJson.trim();
            if (cleanJson.startsWith(',')) {
              cleanJson = cleanJson.substring(1).trim();
            }
            
            const parsed = JSON.parse(cleanJson);
            
            // Check if this looks like citation data
            if (RobustCitationParser.looksLikeCitationJSON(parsed)) {
              // Skip all these lines - they're citation JSON
              i = j;
              foundValidJson = true;
              break;
            }
          } catch {
            // JSON parsing failed, continue accumulating
          }
        }
        
        // Safety: don't scan too far ahead
        if (j - startLine > 30) break;
      }

      // If we didn't find valid citation JSON, keep the original line
      if (!foundValidJson) {
        cleanedLines.push(lines[i]);
      }
    }

    return cleanedLines.join('\n');
  }

  /**
   * Check if parsed JSON looks like citation data
   */
  private static looksLikeCitationJSON(parsed: any): boolean {
    if (!parsed || typeof parsed !== 'object') return false;

    // Direct citation array
    if (Array.isArray(parsed)) {
      return parsed.some(item => 
        item && typeof item === 'object' && 
        ('pageNumber' in item || 'page' in item || 'id' in item)
      );
    }

    // Citation object with citations array
    if (parsed.citations && Array.isArray(parsed.citations)) {
      return true;
    }

    // Citation object with sources array  
    if (parsed.sources && Array.isArray(parsed.sources)) {
      return true;
    }

    return false;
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
        pageNumber: Number.parseInt(id, 10),
        textSnippet: `See page ${id} for details`,
        confidence: 'low' as const,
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
    const normalizedPageNumber = Math.max(
      1,
      Number.parseInt(citation.pageNumber, 10) || 1
    );

    // Log if original page number was problematic for debugging
    if (citation.pageNumber !== normalizedPageNumber) {
    }

    return {
      id: String(citation.id),
      claim: citation.claim || citation.text || `Citation ${citation.id}`,
      pageNumber: normalizedPageNumber,
      textSnippet:
        citation.textSnippet || citation.snippet || citation.text || '',
      confidence: ['high', 'medium', 'low'].includes(citation.confidence)
        ? citation.confidence
        : 'medium',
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

    const citationMap = new Map(citations.map((c) => [c.id, c]));
    const parts: React.ReactNode[] = [];

    // More robust citation reference detection
    const citationRegex = /\[(\d+)\]/g;
    let lastIndex = 0;
    let match;
    let matchCount = 0;

    // Prevent infinite loops
    const maxMatches = 100;

    while (
      (match = citationRegex.exec(content)) !== null &&
      matchCount < maxMatches
    ) {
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
        parts.push(
          renderCitation(citation, `citation-${citationId}-${match.index}`)
        );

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
