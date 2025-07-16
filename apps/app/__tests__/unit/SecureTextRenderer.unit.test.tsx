import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { SecureTextRenderer } from '../../app/(authenticated)/chat/components/SecureTextRenderer';

describe('SecureTextRenderer', () => {
  describe('Citation Filtering During Streaming', () => {
    it('should remove complete citation blocks during streaming', () => {
      const content = `Here is the main content.

CITATIONS:
\`\`\`json
[{"page": 1, "text": "example"}]
\`\`\`

More content after citations.`;

      render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Here is the main content.')).toBeInTheDocument();
      expect(screen.getByText('More content after citations.')).toBeInTheDocument();
      expect(screen.queryByText('CITATIONS:')).not.toBeInTheDocument();
      expect(screen.queryByText('[{"page": 1, "text": "example"}]')).not.toBeInTheDocument();
    });

    it('should remove incomplete citation blocks during streaming', () => {
      const content = `Main content here.

SOURCES:
\`\`\`json
[{"page":`;

      render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Main content here.')).toBeInTheDocument();
      expect(screen.queryByText('SOURCES:')).not.toBeInTheDocument();
      expect(screen.queryByText('[{"page":')).not.toBeInTheDocument();
    });

    it('should remove citation arrays without markdown', () => {
      const content = `Content before.

CITATIONS: [{"source": "doc.pdf", "page": 2}]

Content after.`;

      render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Content before.')).toBeInTheDocument();
      expect(screen.getByText('Content after.')).toBeInTheDocument();
      expect(screen.queryByText('CITATIONS:')).not.toBeInTheDocument();
    });

    it('should remove incomplete JSON objects', () => {
      const content = `Some text here.

SOURCES: {
  "page": 1,
  "text": "incomplete`;

      render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Some text here.')).toBeInTheDocument();
      expect(screen.queryByText('SOURCES:')).not.toBeInTheDocument();
    });

    it('should remove citation headers at end of content', () => {
      const content = `Main response content.

CITATIONS:`;

      render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Main response content.')).toBeInTheDocument();
      expect(screen.queryByText('CITATIONS:')).not.toBeInTheDocument();
    });

    it('should preserve content when not streaming', () => {
      const content = `Response content.

CITATIONS:
\`\`\`json
[{"page": 1}]
\`\`\``;

      render(<SecureTextRenderer content={content} isStreaming={false} />);
      
      expect(screen.getByText('Response content.')).toBeInTheDocument();
      expect(screen.getByText('CITATIONS:')).toBeInTheDocument();
    });
  });

  describe('Basic Text Formatting', () => {
    it('should render headers correctly', () => {
      const content = `# Main Title
## Section Header
### Subsection`;

      render(<SecureTextRenderer content={content} />);
      
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Main Title');
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Section Header');
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Subsection');
    });

    it('should render bullet lists correctly', () => {
      const content = `- First item
- Second item
• Third item`;

      render(<SecureTextRenderer content={content} />);
      
      expect(screen.getByText('First item')).toBeInTheDocument();
      expect(screen.getByText('Second item')).toBeInTheDocument();
      expect(screen.getByText('Third item')).toBeInTheDocument();
    });

    it('should render numbered lists correctly', () => {
      const content = `1. First step
2. Second step
3. Third step`;

      render(<SecureTextRenderer content={content} />);
      
      expect(screen.getByText('First step')).toBeInTheDocument();
      expect(screen.getByText('Second step')).toBeInTheDocument();
      expect(screen.getByText('Third step')).toBeInTheDocument();
    });

    it('should handle line breaks within paragraphs', () => {
      const content = `First line
Second line

New paragraph`;

      render(<SecureTextRenderer content={content} />);
      
      expect(screen.getByText('First line')).toBeInTheDocument();
      expect(screen.getByText('Second line')).toBeInTheDocument();
      expect(screen.getByText('New paragraph')).toBeInTheDocument();
    });

    it('should apply custom className', () => {
      const content = 'Test content';
      const { container } = render(
        <SecureTextRenderer content={content} className="custom-class" />
      );
      
      expect(container.firstChild).toHaveClass('custom-class');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty content', () => {
      render(<SecureTextRenderer content="" />);
      // Should not crash and render empty div
      expect(document.querySelector('.whitespace-pre-wrap')).toBeInTheDocument();
    });

    it('should handle content with only whitespace', () => {
      render(<SecureTextRenderer content="   \n   \n   " />);
      expect(document.querySelector('.whitespace-pre-wrap')).toBeInTheDocument();
    });

    it('should handle multiple citation blocks in same content', () => {
      const content = `Content here.

CITATIONS:
\`\`\`json
[{"page": 1}]
\`\`\`

More content.

SOURCES:
\`\`\`json
[{"page": 2}]
\`\`\`

Final content.`;

      const { container } = render(<SecureTextRenderer content={content} isStreaming={true} />);
      
      expect(screen.getByText('Content here.')).toBeInTheDocument();
      expect(screen.getByText('More content.')).toBeInTheDocument();
      expect(screen.getByText('Final content.')).toBeInTheDocument();
      
      // Test that the JSON content is actually filtered out
      expect(container.textContent).not.toContain('[{"page": 1}]');
      expect(container.textContent).not.toContain('[{"page": 2}]');
      expect(container.textContent).not.toContain('```json');
    });
  });
}); 