'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { AlertTriangle, X } from 'lucide-react';
import type { ChatError } from '../types/message-store.types';

interface ChatErrorDisplayProps {
  error: ChatError | null;
  onDismiss: () => void;
}

export function ChatErrorDisplay({ error, onDismiss }: ChatErrorDisplayProps) {
  if (!error) {
    return null;
  }

  return (
    <div className="border-t bg-destructive/10 p-3">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <p className="font-medium text-destructive text-sm">
            {error.message || 'An unexpected error occurred. Please try again.'}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDismiss}
          className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <X className="size-4" />
          <span className="sr-only">Dismiss error</span>
        </Button>
      </div>
    </div>
  );
}
