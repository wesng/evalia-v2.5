import { useEffect, useMemo, useState } from 'react';
import { RobustCitationParser } from './RobustCitationParser';

interface CitationParsingOptions {
  enableStreaming?: boolean;
  minContentLength?: number;
  debounceMs?: number;
}

interface ParsedCitation {
  id: string;
  title: string;
  page?: number;
  excerpt?: string;
  confidence: 'high' | 'medium' | 'low';
}

interface CitationParsingResult {
  cleanedContent: string;
  citations: ParsedCitation[];
  isStreaming: boolean;
  hasPartialCitations: boolean;
  rawCitationsRemoved: number;
}

const STREAMING_INDICATORS = [
  'CITATIONS:',
  'Citations:',
  'SOURCES:',
  'Sources:',
  '```json',
  '"citations"',
  '"sources"',
];

export function useSafeCitationParsing(
  content: string,
  isStreaming = false,
  options: CitationParsingOptions = {}
): CitationParsingResult {
  const {
    enableStreaming = true,
    minContentLength = 10,
    debounceMs = 100,
  } = options;

  const [debouncedContent, setDebouncedContent] = useState(content);
  const [_lastProcessedContent, setLastProcessedContent] = useState('');

  // Debounce content updates during streaming
  useEffect(() => {
    if (!isStreaming || !enableStreaming) {
      setDebouncedContent(content);
      return;
    }

    const timer = setTimeout(() => {
      setDebouncedContent(content);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [content, isStreaming, enableStreaming, debounceMs]);

  const result = useMemo((): CitationParsingResult => {
    const workingContent =
      enableStreaming && isStreaming ? debouncedContent : content;

    // Don't process very short content
    if (workingContent.length < minContentLength) {
      return {
        cleanedContent: workingContent,
        citations: [],
        isStreaming,
        hasPartialCitations: false,
        rawCitationsRemoved: 0,
      };
    }

    // Check for streaming citation indicators
    const hasStreamingIndicators = STREAMING_INDICATORS.some((indicator) =>
      workingContent.includes(indicator)
    );

    // During streaming, be more conservative about parsing
    if (isStreaming && enableStreaming && hasStreamingIndicators) {
      // More sophisticated check for incomplete content
      const isLikelyIncomplete = !!(
        // Case 1: CITATIONS: at end with no opening brace
        (
          workingContent.match(/CITATIONS?:\s*$/i) ||
          // Case 2: CITATIONS: with opening brace but no closing brace after the last opening brace
          (workingContent.includes('CITATIONS:') &&
            workingContent.includes('{') &&
            !workingContent.includes('}', workingContent.lastIndexOf('{'))) ||
          // Case 3: Incomplete markdown code block
          (workingContent.includes('```json') &&
            !workingContent.includes(
              '```',
              workingContent.indexOf('```json') + 7
            )) ||
          // Case 4: Incomplete JSON structure (has opening but clearly incomplete)
          workingContent.match(
            /CITATIONS?:\s*\{\s*"citations"\s*:\s*\[\s*$/i
          ) ||
          // Case 5: Citation indicator with opening but incomplete structure
          workingContent.match(/CITATIONS?:\s*\{\s*$/i)
        )
      );

      if (isLikelyIncomplete) {
        return {
          cleanedContent: workingContent,
          citations: [],
          isStreaming: true,
          hasPartialCitations: true,
          rawCitationsRemoved: 0,
        };
      }
    }

    try {
      const parsed = RobustCitationParser.parseMessage(workingContent);

      // Track if we actually removed any raw citation blocks
      const rawCitationsRemoved =
        workingContent.length - parsed.content.length > 50
          ? Math.floor((workingContent.length - parsed.content.length) / 100)
          : 0;

      // Update last processed content for debugging
      setLastProcessedContent(workingContent);

      return {
        cleanedContent: parsed.content,
        citations: parsed.citations.map((citation: any) => ({
          id: citation.id,
          title:
            citation.claim ||
            citation.title ||
            citation.source ||
            'Unknown Source',
          page: citation.pageNumber,
          excerpt: citation.textSnippet,
          confidence: citation.confidence || 'medium',
        })),
        isStreaming,
        hasPartialCitations:
          hasStreamingIndicators && parsed.citations.length === 0,
        rawCitationsRemoved,
      };
    } catch (_error) {
      // Fallback: Clean obvious citation markers during streaming
      let cleanedContent = workingContent;
      let rawCitationsRemoved = 0;

      if (isStreaming) {
        // Remove incomplete JSON blocks
        cleanedContent = cleanedContent.replace(
          /CITATIONS?:\s*```json[\s\S]*?(?:```|$)/gi,
          ''
        );
        cleanedContent = cleanedContent.replace(
          /SOURCES?:\s*```json[\s\S]*?(?:```|$)/gi,
          ''
        );

        // Count removals
        rawCitationsRemoved =
          workingContent.length !== cleanedContent.length ? 1 : 0;
      }

      return {
        cleanedContent: cleanedContent.trim(),
        citations: [],
        isStreaming,
        hasPartialCitations: hasStreamingIndicators,
        rawCitationsRemoved,
      };
    }
  }, [
    debouncedContent,
    content,
    isStreaming,
    enableStreaming,
    minContentLength,
  ]);

  return result;
}

// Helper hook for debugging citation parsing
export function useCitationDebugInfo() {
  const [debugInfo, setDebugInfo] = useState<{
    lastParsed: string;
    lastCitationCount: number;
    lastError: string | null;
  }>({
    lastParsed: '',
    lastCitationCount: 0,
    lastError: null,
  });

  const updateDebugInfo = (
    content: string,
    citationCount: number,
    error?: string
  ) => {
    setDebugInfo({
      lastParsed:
        content.substring(0, 200) + (content.length > 200 ? '...' : ''),
      lastCitationCount: citationCount,
      lastError: error || null,
    });
  };

  return { debugInfo, updateDebugInfo };
}
