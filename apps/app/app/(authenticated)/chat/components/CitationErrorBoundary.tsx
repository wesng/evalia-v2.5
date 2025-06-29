'use client';

import React from 'react';
import { SecureTextRenderer } from './SecureTextRenderer';

interface CitationErrorBoundaryState {
  hasError: boolean;
  errorMessage?: string;
}

interface CitationErrorBoundaryProps {
  children: React.ReactNode;
  fallbackContent: string;
}

/**
 * Error boundary specifically for citation rendering
 * Ensures users never see raw JSON even if citation components crash
 */
export class CitationErrorBoundary extends React.Component<
  CitationErrorBoundaryProps,
  CitationErrorBoundaryState
> {
  constructor(props: CitationErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): CitationErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message,
    };
  }

  componentDidCatch(_error: Error, _errorInfo: React.ErrorInfo) {
    // In production, you might want to send this to an error reporting service
  }

  render() {
    if (this.state.hasError) {
      // Fallback UI: render the content safely without citations
      return (
        <div className="flex flex-col gap-2">
          <SecureTextRenderer content={this.props.fallbackContent} />
          <div className="text-muted-foreground text-xs italic">
            Citations temporarily unavailable
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
