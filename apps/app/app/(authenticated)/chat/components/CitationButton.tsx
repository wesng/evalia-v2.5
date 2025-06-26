'use client';

import { Badge } from '@repo/design-system/components/ui/badge';
import { 
  Popover, 
  PopoverContent, 
  PopoverTrigger 
} from '@repo/design-system/components/ui/popover';
import { FileText } from 'lucide-react';
import { cn } from '@repo/design-system/lib/utils';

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
  className 
}: CitationButtonProps) => {
  const confidenceColor = {
    high: 'bg-green-50 border-green-200 text-green-800',
    medium: 'bg-yellow-50 border-yellow-200 text-yellow-800', 
    low: 'bg-red-50 border-red-200 text-red-800'
  }[citation.confidence];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Badge
          variant="outline"
          className={cn(
            'cursor-pointer text-xs font-mono hover:bg-accent transition-colors mx-0.5 focus:ring-2 focus:ring-offset-2 focus:ring-primary',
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
            <FileText className="w-4 h-4 mt-0.5 text-muted-foreground flex-shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium">Page {citation.pageNumber}</span>
                <Badge 
                  variant="secondary" 
                  className={cn('text-xs', confidenceColor)}
                >
                  {citation.confidence}
                </Badge>
              </div>
              <blockquote className="border-l-2 border-muted pl-3 text-sm text-muted-foreground italic">
                "{citation.textSnippet}"
              </blockquote>
            </div>
          </div>
          
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground">
              <strong>Referenced claim:</strong> {citation.claim}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};