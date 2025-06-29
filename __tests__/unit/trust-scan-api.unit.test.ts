import { POST } from '@/app/api/trust-scan/route';
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Mock the AI and storage dependencies
vi.mock('@repo/ai', () => ({
  parsePDFWithFallback: vi.fn(),
  analyzeDocumentText: vi.fn(),
  calculateTrustScore: vi.fn(),
  validatePDFContent: vi.fn(),
}));

vi.mock('@repo/storage', () => ({
  storage: {
    upload: vi.fn(),
  },
}));

vi.mock('crypto', () => ({
  randomUUID: () => 'test-report-id-123',
}));

describe('Trust Scan API - Revenue Critical', () => {
  const mockPDFFile = new File(['mock pdf content'], 'test-contract.pdf', {
    type: 'application/pdf',
  });

  beforeEach(() => {
    vi.clearAllMocks();
    console.log = vi.fn();
    console.error = vi.fn();
  });

  test('rejects requests without file', async () => {
    const formData = new FormData();
    formData.append('documentType', 'contract');

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error.message).toBe('No file provided for trust scan analysis');
    expect(data.error.type).toBe('validation_error');
  });

  test('rejects non-PDF files', async () => {
    const wordFile = new File(['test'], 'contract.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const formData = new FormData();
    formData.append('file', wordFile);
    formData.append('documentType', 'contract');

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(422);
    expect(data.error.message).toContain('File type not allowed');
    expect(data.error.type).toBe('file_processing_error');
  });

  test('successfully processes valid PDF and returns report', async () => {
    // Mock successful PDF processing
    const { parsePDFWithFallback, analyzeDocumentText, calculateTrustScore } =
      await import('@repo/ai');
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload)
      .mockResolvedValueOnce({ url: 'https://test.com/doc.pdf' })
      .mockResolvedValueOnce({ url: 'https://test.com/report.json' });

    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Sample contract text with important clauses.',
      pages: 5,
      source: 'pdf2json',
      pageContents: ['Page 1 content', 'Page 2 content'],
    });

    vi.mocked(analyzeDocumentText).mockResolvedValue({
      overallRisk: 'Medium' as const,
      summary: 'Contract analysis completed',
      flaggedClauses: [
        {
          clause: 'Liability limitation clause',
          risk: 'Medium' as const,
          explanation: 'Limited liability terms',
          pageReference: 'Page 2',
        },
      ],
      documentMetadata: {
        totalPages: 5,
        charactersAnalyzed: 45,
        analysisTimestamp: '2024-01-01T00:00:00Z',
      },
    });

    vi.mocked(calculateTrustScore).mockReturnValue(75);

    const formData = new FormData();
    formData.append('file', mockPDFFile);

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.reportId).toBe('test-report-id-123');
    expect(data.summary.pages).toBe(5);
    expect(data.summary.overallRisk).toBe('Medium');
    expect(data.summary.trustScore).toBe(75);
    expect(data.summary.flaggedClauses).toBe(1);
  });

  test('handles PDF parsing failures gracefully', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload).mockResolvedValue({
      url: 'https://test.com/doc.pdf',
    });
    vi.mocked(parsePDFWithFallback).mockRejectedValue(
      new Error('Parsing failed')
    );

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('documentType', 'contract');

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error.message).toBeDefined();
    expect(data.error.type).toBe('internal_error');
  });

  test('handles AI analysis failures with proper error messages', async () => {
    const { parsePDFWithFallback, analyzeDocumentText } = await import(
      '@repo/ai'
    );
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload).mockResolvedValue({
      url: 'https://test.com/doc.pdf',
    });
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Valid PDF content',
      pages: 2,
      source: 'pdf2json',
      pageContents: ['Page 1'],
    });

    vi.mocked(analyzeDocumentText).mockRejectedValue(
      new Error('AI analysis failed: Service unavailable')
    );

    const formData = new FormData();
    formData.append('file', mockPDFFile);

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(503);
    // Updated to match new standardized error format
    expect(data.error.message).toContain('AI analysis failed');
    expect(data.error.type).toBe('ai_service_error');
  });

  test('logs processing steps for debugging', async () => {
    const { parsePDFWithFallback, analyzeDocumentText, calculateTrustScore } =
      await import('@repo/ai');
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload).mockResolvedValue({
      url: 'https://test.com/doc.pdf',
    });
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'PDF content',
      pages: 1,
      source: 'pdf2json',
      pageContents: ['Page 1'],
    });
    vi.mocked(analyzeDocumentText).mockResolvedValue({
      overallRisk: 'Low' as const,
      summary: 'Analysis complete',
      flaggedClauses: [],
      documentMetadata: {
        totalPages: 1,
        charactersAnalyzed: 11,
        analysisTimestamp: '2024-01-01T00:00:00Z',
      },
    });
    vi.mocked(calculateTrustScore).mockReturnValue(85);

    const formData = new FormData();
    formData.append('file', mockPDFFile);

    const request = new Request('http://localhost/api/trust-scan', {
      method: 'POST',
      body: formData,
    });

    await POST(request);

    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining(
        '[Trust Scan] Starting analysis for file: test-contract.pdf'
      )
    );
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Trust Scan] Document parsing complete')
    );
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Trust Scan] Trust Score calculated: 85')
    );
  });
});
