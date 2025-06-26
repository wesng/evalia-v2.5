'use client';

import { Badge } from '@repo/design-system/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@repo/design-system/components/ui/popover';
import { cn } from '@repo/design-system/lib/utils';
import { FileText } from 'lucide-react';

export interface CitationMetadata {
  id: string;
  claim: string;
  pageNumber: number;
  textSnippet: string;
  confidence: 'high' | 'medium' | 'low';
}

interface CitationButtonProps {
  citation: CitationMetadata;
  onClick?: () => void;
  className?: string;
}

export const CitationButton = ({
  citation,
  onClick,
  className,
}: CitationButtonProps) => {
  const confidenceColor = {
    high: 'bg-green-50 border-green-200 text-green-800',
    medium: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    low: 'bg-red-50 border-red-200 text-red-800',
  }[citation.confidence];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Badge
          variant="outline"
          className={cn(
            'mx-0.5 cursor-pointer font-mono text-xs transition-colors hover:bg-accent focus:ring-2 focus:ring-primary focus:ring-offset-2',
            className
          )}
          onClick={onClick}
          role="button"
          tabIndex={0}
          aria-label={`Citation ${citation.id}: View source on page ${citation.pageNumber}`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick?.();
            }
          }}
        >
          [{citation.id}]
        </Badge>
      </PopoverTrigger>
      <PopoverContent className="w-80" side="top">
        <div className="space-y-3">
          <div className="flex items-start gap-2">
            <FileText className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
            <div className="flex-1">
              <div className="mb-2 flex items-center gap-2">
                <span className="font-medium text-sm">
                  Page {citation.pageNumber}
                </span>
                <Badge
                  variant="secondary"
                  className={cn('text-xs', confidenceColor)}
                >
                  {citation.confidence}
                </Badge>
              </div>
              <blockquote className="border-muted border-l-2 pl-3 text-muted-foreground text-sm italic">
                "{citation.textSnippet}"
              </blockquote>
            </div>
          </div>

          <div className="border-t pt-2">
            <p className="text-muted-foreground text-xs">
              <strong>Referenced claim:</strong> {citation.claim}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};
