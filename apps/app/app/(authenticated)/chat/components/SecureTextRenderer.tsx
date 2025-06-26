'use client';

import React from 'react';

interface SecureTextRendererProps {
  content: string;
  className?: string;
}

/**
 * Secure text renderer that handles basic formatting without markdown injection risks
 * Safely renders text with line breaks and basic structure
 */
export const SecureTextRenderer = ({
  content,
  className = '',
}: SecureTextRendererProps) => {
  // Split by double line breaks to create paragraphs
  const paragraphs = content.split(/\n\s*\n/);

  return (
    <div className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {paragraphs.map((paragraph, index) => {
        // Handle single line breaks within paragraphs
        const lines = paragraph.split('\n');

        return (
          <div key={index} className={index > 0 ? 'mt-4' : ''}>
            {lines.map((line, lineIndex) => (
              <React.Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {renderLineWithBasicFormatting(line)}
              </React.Fragment>
            ))}
          </div>
        );
      })}
    </div>
  );
};

/**
 * Safely render a line with basic formatting (headers, lists) without markdown injection
 */
function renderLineWithBasicFormatting(line: string): React.ReactNode {
  const trimmed = line.trim();

  // Handle headers
  if (trimmed.startsWith('### ')) {
    return (
      <h3 className="mt-4 mb-2 font-semibold text-lg">{trimmed.slice(4)}</h3>
    );
  }
  if (trimmed.startsWith('## ')) {
    return (
      <h2 className="mt-4 mb-2 font-semibold text-xl">{trimmed.slice(3)}</h2>
    );
  }
  if (trimmed.startsWith('# ')) {
    return <h1 className="mt-4 mb-2 font-bold text-2xl">{trimmed.slice(2)}</h1>;
  }

  // Handle list items
  if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
    return (
      <div className="ml-4 flex items-start gap-2">
        <span className="mt-1 text-muted-foreground">•</span>
        <span>{trimmed.slice(2)}</span>
      </div>
    );
  }

  // Handle numbered lists
  const numberedMatch = trimmed.match(/^(\d+)\.\s/);
  if (numberedMatch) {
    return (
      <div className="ml-4 flex items-start gap-2">
        <span className="font-medium text-muted-foreground">
          {numberedMatch[1]}.
        </span>
        <span>{trimmed.slice(numberedMatch[0].length)}</span>
      </div>
    );
  }

  // Regular text - escape any potential HTML
  return <span>{trimmed}</span>;
}
