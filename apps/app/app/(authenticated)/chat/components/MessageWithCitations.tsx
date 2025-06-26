'use client';

import type { Message } from '../types/message-store.types';
import { CitationButton, type CitationMetadata } from './CitationButton';
import { CitationErrorBoundary } from './CitationErrorBoundary';
import { RobustCitationParser } from './RobustCitationParser';
import { SecureTextRenderer } from './SecureTextRenderer';
import { useSafeCitationParsing } from './useSafeCitationParsing';

type MessageWithCitationsProps = {
  data: Message;
  onCitationClick?: (citation: CitationMetadata) => void;
  isStreaming?: boolean;
};

export const MessageWithCitations = ({
  data,
  onCitationClick,
  isStreaming = false,
}: MessageWithCitationsProps) => {
  // Use streaming-aware citation parsing hook
  const parseResult = useSafeCitationParsing(data.content, isStreaming, {
    enableStreaming: true,
    minContentLength: 10,
    debounceMs: 100,
  });

  // Convert hook results to expected format
  const citationMetadata: CitationMetadata[] = parseResult.citations.map(
    (citation) => ({
      id: citation.id,
      claim: citation.title,
      pageNumber: citation.page || 1,
      textSnippet: citation.excerpt || '',
      confidence: citation.confidence,
    })
  );

  return (
    <CitationErrorBoundary fallbackContent={parseResult.cleanedContent}>
      <div className="flex flex-col gap-2">
        {/* Show streaming indicator if content is being processed */}
        {parseResult.hasPartialCitations && (
          <div className="text-muted-foreground text-xs italic">
            Processing citations...
          </div>
        )}

        {data.role === 'assistant' && citationMetadata.length > 0 ? (
          // For assistant messages with citations, render with citation buttons
          <div className="whitespace-pre-wrap leading-relaxed">
            {RobustCitationParser.renderWithCitations(
              parseResult.cleanedContent,
              citationMetadata,
              (citation: CitationMetadata, key: string) => (
                <CitationButton
                  key={key}
                  citation={citation}
                  onClick={() => onCitationClick?.(citation)}
                  className="mx-1 inline"
                />
              )
            )}
          </div>
        ) : (
          // For user messages or messages without citations, use secure formatting
          <SecureTextRenderer content={parseResult.cleanedContent} />
        )}

        {/* Citation summary for assistant messages */}
        {data.role === 'assistant' && citationMetadata.length > 0 && (
          <div className="mt-2 border-muted-foreground/20 border-t pt-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-2 text-muted-foreground text-xs">
                Sources:
              </span>
              {citationMetadata.map((citation: CitationMetadata) => (
                <CitationButton
                  key={`summary-${citation.id}`}
                  citation={citation}
                  onClick={() => onCitationClick?.(citation)}
                  className="scale-90"
                />
              ))}
            </div>
          </div>
        )}

        {/* Debug info for development */}
        {process.env.NODE_ENV === 'development' &&
          parseResult.rawCitationsRemoved > 0 && (
            <div className="rounded bg-orange-50 p-1 text-orange-600 text-xs">
              Debug: Removed {parseResult.rawCitationsRemoved} raw citation
              blocks
            </div>
          )}
      </div>
    </CitationErrorBoundary>
  );
};
