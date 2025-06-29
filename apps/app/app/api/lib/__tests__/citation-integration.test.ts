/**
 * Integration test for citation feature with real document processing
 */

import { describe, expect, test, vi } from 'vitest';

// Mock external dependencies
vi.mock('@repo/ai', () => ({
  parsePDFWithFallback: vi.fn(),
}));

vi.mock('../document-cache', () => ({
  getCachedDocumentContent: vi.fn(),
}));

describe('Citation Integration Test', () => {
  test('end-to-end citation extraction with mock document', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { getCachedDocumentContent } = await import('../document-cache');

    // Mock PDF parser result
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Sample contract text with payment terms.',
      pages: 2,
      source: 'extracted' as const,
      pageContents: [
        { pageNumber: 1, text: 'This is a service agreement.' },
        { pageNumber: 2, text: 'Payment terms are Net 30 days from invoice.' },
      ],
    });

    // Mock cached document
    vi.mocked(getCachedDocumentContent).mockResolvedValue({
      id: 'test-doc',
      documentId: 'test-doc',
      fileName: 'test.pdf',
      documentUrl: 'https://example.com/test.pdf',
      parsedText: 'Sample contract text',
      pages: 2,
      characters: 100,
      parseSource: 'extracted',
      parseTimestamp: new Date(),
      accessCount: 1,
      lastAccessedAt: new Date(),
    });

    // Test citation processing
    const { processCitationsInResponse } = await import('../citation-utils');

    const mockAIResponse =
      'The payment terms specify Net 30 days. This is standard practice. CITATIONS: {"citations": [{"id": "1", "claim": "Payment terms are Net 30 days", "pageNumber": 2, "textSnippet": "Payment terms are Net 30 days from invoice", "confidence": "high"}]}';

    const result = await processCitationsInResponse(
      mockAIResponse,
      [
        { pageNumber: 1, text: 'This is a service agreement.' },
        { pageNumber: 2, text: 'Payment terms are Net 30 days from invoice.' },
      ],
      2,
      'test-correlation',
      'test-doc'
    );

    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].pageNumber).toBe(2);
    expect(result.citations[0].confidence).toBe('high');
    expect(result.citations[0].textSnippet).toContain(
      'Payment terms are Net 30 days'
    );
  });
});
