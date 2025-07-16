'use client';

import type { Message } from '../types/message-store.types';
import { CitationButton, type CitationMetadata } from './CitationButton';
import { CitationErrorBoundary } from './CitationErrorBoundary';
import { RobustCitationParser } from './RobustCitationParser';
import { SecureTextRenderer } from './SecureTextRenderer';
import { useSafeCitationParsing } from './useSafeCitationParsing';
import { Loader2 } from 'lucide-react';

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
  // During streaming: show content immediately, skip citation processing
  // After streaming: process citations normally
  if (isStreaming) {
    return (
      <CitationErrorBoundary fallbackContent={data.content}>
        <div className="flex flex-col gap-2">
          {/* Show content immediately during streaming with JSON filtering */}
          <SecureTextRenderer content={data.content} isStreaming={true} />
        </div>
      </CitationErrorBoundary>
    );
  }

  // After streaming completes: full citation processing
  const parseResult = useSafeCitationParsing(data.content, false, {
    enableStreaming: false,
    minContentLength: 10,
    debounceMs: 0,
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
        {/* Show loading spinner inline when content is being processed */}
        {parseResult.hasPartialCitations && (
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Processing citations...</span>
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
      </div>
    </CitationErrorBoundary>
  );
};
