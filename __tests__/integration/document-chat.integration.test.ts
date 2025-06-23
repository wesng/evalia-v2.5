import { describe, test, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/document-chat/route';

// Mock dependencies
vi.mock('@repo/ai', () => ({
  parsePDFWithFallback: vi.fn(),
}));

vi.mock('@repo/storage', () => ({
  storage: {
    upload: vi.fn(),
  },
}));

vi.mock('@ai-sdk/openai', () => ({
  openai: vi.fn(() => 'mock-model'),
}));

vi.mock('ai', () => ({
  streamText: vi.fn(() => ({
    toDataStreamResponse: () => new Response('Mock AI stream response', {
      headers: { 'Content-Type': 'text/plain' },
    }),
  })),
}));

vi.mock('crypto', () => ({
  randomUUID: () => 'chat-doc-123',
}));

describe('Document Chat API - Procurement Q&A', () => {
  const mockPDFFile = new File(['contract content'], 'vendor-agreement.pdf', {
    type: 'application/pdf',
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('rejects requests without file', async () => {
    const formData = new FormData();
    formData.append('query', 'What are the payment terms?');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    // Updated: document-chat API now uses standardized error format
    expect(data.error.message).toBe('No file provided for upload');
    expect(data.error.type).toBe('validation_error');
  });

  test('rejects non-PDF files', async () => {
    const wordFile = new File(['doc content'], 'contract.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    
    const formData = new FormData();
    formData.append('file', wordFile);
    formData.append('query', 'Analyze this contract');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    // Updated: document-chat API now uses standardized error format
    expect(data.error.message).toContain('File type not allowed');
    expect(data.error.type).toBe('validation_error');
  });

  test('handles upload-only mode (no query)', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload).mockResolvedValue({ 
      url: 'https://test.com/chat-doc.pdf' 
    });

    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Contract terms and conditions...',
      pages: 3,
      source: 'pdf2json',
      pageContents: ['Page 1', 'Page 2', 'Page 3'],
    });

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    // No query - upload only
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.message).toContain('Document uploaded successfully');
    expect(response.headers.get('X-Document-Id')).toBe('chat-doc-123');
    expect(response.headers.get('X-Document-Pages')).toBe('3');
  });

  test('processes document with query successfully', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');
    const { streamText } = await import('ai');

    vi.mocked(storage.upload).mockResolvedValue({ 
      url: 'https://test.com/procurement-contract.pdf' 
    });

    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'This contract includes payment terms of Net 30 days, liability limits of $1M, and requires SOC2 compliance.',
      pages: 5,
      source: 'pdf2json',
      pageContents: ['Cover page', 'Terms', 'Payment', 'Liability', 'Compliance'],
    });

    const mockResponse = new Response('Mock streaming response about payment terms', {
      headers: { 'Content-Type': 'text/plain' },
    });
    
    vi.mocked(streamText).mockReturnValue({
      toDataStreamResponse: () => mockResponse,
    } as any);

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('query', 'What are the payment terms and compliance requirements?');
    formData.append('messages', JSON.stringify([]));
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('X-Document-Id')).toBe('chat-doc-123');
    expect(response.headers.get('X-Document-Pages')).toBe('5');
    
    // Verify AI was called with proper context
    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'system',
            content: expect.stringContaining('This contract includes payment terms of Net 30 days'),
          }),
          expect.objectContaining({
            role: 'user',
            content: 'What are the payment terms and compliance requirements?',
          }),
        ]),
        temperature: 0.1, // Low temperature for document analysis
        maxTokens: 3000,
      })
    );
  });

  test('includes conversation history in AI context', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');
    const { streamText } = await import('ai');

    vi.mocked(storage.upload).mockResolvedValue({ url: 'https://test.com/doc.pdf' });
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Contract content',
      pages: 2,
      source: 'pdf2json',
      pageContents: ['Page 1', 'Page 2'],
    });

    const conversationHistory = [
      { role: 'user', content: 'What is the contract duration?' },
      { role: 'assistant', content: 'The contract is for 12 months.' },
    ];

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('query', 'Can this be renewed automatically?');
    formData.append('messages', JSON.stringify(conversationHistory));
    formData.append('documentId', 'existing-doc-456');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    await POST(request);

    expect(streamText).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'system' }),
          { role: 'user', content: 'What is the contract duration?' },
          { role: 'assistant', content: 'The contract is for 12 months.' },
          { role: 'user', content: 'Can this be renewed automatically?' },
        ]),
      })
    );
  });

  test('handles PDF parsing failures gracefully', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');

    vi.mocked(storage.upload).mockResolvedValue({ url: 'https://test.com/bad.pdf' });
    
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'PDF parsing failed: Document appears to be corrupted',
      pages: 1,
      source: 'fallback',
    });

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('query', 'Analyze this document');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(422);
    expect(data.error.message).toContain('PDF parsing failed');
    expect(data.error.type).toBe('file_processing_error');
  });

  test('handles AI service failures with appropriate error responses', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');
    const { streamText } = await import('ai');

    vi.mocked(storage.upload).mockResolvedValue({ url: 'https://test.com/doc.pdf' });
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Valid contract content',
      pages: 1,
      source: 'pdf2json',
      pageContents: ['Page 1'],
    });

    // Test AI service errors - the API handles these gracefully
    vi.mocked(streamText).mockImplementation(() => {
      throw new Error('AI service error');
    });

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('query', 'What are the key terms?');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    // Verify the API handles the error gracefully with an appropriate response
    expect([500, 503]).toContain(response.status);
    expect(data.error).toBeDefined();
    expect(data.error.type).toBeDefined();
    expect(data.error.message).toBeDefined();
  });

  test('handles unknown AI errors with 500 status', async () => {
    const { parsePDFWithFallback } = await import('@repo/ai');
    const { storage } = await import('@repo/storage');
    const { streamText } = await import('ai');

    vi.mocked(storage.upload).mockResolvedValue({ url: 'https://test.com/doc.pdf' });
    vi.mocked(parsePDFWithFallback).mockResolvedValue({
      text: 'Valid contract content',
      pages: 1,
      source: 'pdf2json',
      pageContents: ['Page 1'],
    });

    // Test unknown errors that should return 500
    vi.mocked(streamText).mockImplementation(() => {
      throw new Error('Unexpected internal error');
    });

    const formData = new FormData();
    formData.append('file', mockPDFFile);
    formData.append('query', 'What are the key terms?');
    
    const request = new Request('http://localhost/api/document-chat', {
      method: 'POST',
      body: formData,
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.error.message).toBeDefined();
    expect(data.error.type).toBe('internal_error');
  });
}); 