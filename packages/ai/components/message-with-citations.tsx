import { twMerge } from 'tailwind-merge';
import { CitationButton, type CitationMetadata } from './citation-button';

// Re-export for convenience
export type { CitationMetadata };

// Simple message type to avoid conflicts
type SimpleMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
};

type MessageWithCitationsProps = {
  data: SimpleMessage;
  onCitationClick?: (citation: CitationMetadata) => void;
};

interface ParsedMessage {
  content: string;
  citations: CitationMetadata[];
}

/**
 * Parses AI response to extract citations and clean content
 */
function parseMessageWithCitations(content: string): ParsedMessage {
  try {
    // Look for CITATIONS: followed by JSON
    const citationMatch = content.match(/CITATIONS:\s*(\{[\s\S]*\})/);
    
    if (!citationMatch) {
      return { content, citations: [] };
    }

    // Extract and parse citations
    const citationJSON = citationMatch[1];
    const citationData = JSON.parse(citationJSON);
    const citations: CitationMetadata[] = citationData.citations || [];

    // Remove the raw citation JSON from content
    const cleanContent = content.replace(/CITATIONS:\s*\{[\s\S]*\}/, '').trim();

    return { content: cleanContent, citations };
  } catch (error) {
    console.warn('Failed to parse citations:', error);
    return { content, citations: [] };
  }
}

/**
 * Renders content with inline citation buttons
 */
function renderContentWithCitations(
  content: string, 
  citations: CitationMetadata[],
  onCitationClick?: (citation: CitationMetadata) => void
): React.ReactNode {
  if (citations.length === 0) {
    return content;
  }

  // Split content into parts and insert citation buttons
  let result = content;
  const citationMap = new Map(citations.map(c => [c.id, c]));
  
  // Find and replace citation references like [1], [2], etc.
  const citationRegex = /\[(\d+)\]/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = citationRegex.exec(content)) !== null) {
    const citationId = match[1];
    const citation = citationMap.get(citationId);
    
    if (citation) {
      // Add text before citation
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }
      
      // Add citation button
      parts.push(
        <CitationButton
          key={`citation-${citationId}`}
          citation={citation}
          onClick={() => onCitationClick?.(citation)}
        />
      );
      
      lastIndex = match.index + match[0].length;
    }
  }
  
  // Add remaining text
  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }

  return parts.length > 0 ? parts : content;
}

export const MessageWithCitations = ({ 
  data, 
  onCitationClick 
}: MessageWithCitationsProps) => {
  const { content, citations } = parseMessageWithCitations(data.content);
  
  return (
    <div
      className={twMerge(
        'flex max-w-[80%] flex-col gap-2 rounded-xl px-4 py-2',
        data.role === 'user'
          ? 'self-end bg-foreground text-background'
          : 'self-start bg-muted'
      )}
    >
      {data.role === 'assistant' && citations.length > 0 ? (
        // For assistant messages with citations, render with citation buttons
        <div className="prose prose-sm max-w-none whitespace-pre-wrap">
          {renderContentWithCitations(content, citations, onCitationClick)}
        </div>
      ) : (
        // For user messages or messages without citations, use plain text with formatting
        <div className="whitespace-pre-wrap">{content}</div>
      )}
      
      {/* Citation summary for assistant messages */}
      {data.role === 'assistant' && citations.length > 0 && (
        <div className="mt-2 pt-2 border-t border-muted-foreground/20">
          <div className="flex flex-wrap gap-1 items-center">
            <span className="text-xs text-muted-foreground mr-2">Sources:</span>
            {citations.map((citation) => (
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
  );
}; 