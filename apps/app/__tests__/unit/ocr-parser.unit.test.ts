import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('OCR Parser', () => {
  let runOcr: any, isOcrSuitable: any, getOcrErrorMessage: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.GOOGLE_CLOUD_VISION_API_KEY = 'test-api-key';
    
    // Import the module after setting up mocks
    const ocrModule = await import('@repo/ai/lib/ocr-parser');
    runOcr = ocrModule.runOcr;
    isOcrSuitable = ocrModule.isOcrSuitable;
    getOcrErrorMessage = ocrModule.getOcrErrorMessage;
  });

  afterEach(() => {
    delete process.env.GOOGLE_CLOUD_VISION_API_KEY;
  });

  describe('runOcr', () => {
    it('should successfully process document with text', async () => {
      const mockResponse = {
        responses: [
          {
            fullTextAnnotation: {
              text: 'This is a test contract document.',
            },
            textAnnotations: [
              { description: 'This is a test contract document.' }, // Full text (skipped)
              {
                description: 'This',
                confidence: 0.95,
                boundingPoly: {
                  vertices: [
                    { x: 10, y: 20 },
                    { x: 50, y: 20 },
                    { x: 50, y: 40 },
                    { x: 10, y: 40 },
                  ],
                },
              },
              {
                description: 'is',
                confidence: 0.93,
                boundingPoly: {
                  vertices: [
                    { x: 55, y: 20 },
                    { x: 75, y: 20 },
                    { x: 75, y: 40 },
                    { x: 55, y: 40 },
                  ],
                },
              },
            ],
          },
        ],
      };

      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)), // Mock PDF data
      });
      
      // Mock Vision API response second
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await runOcr('https://example.com/document.pdf', 2);

      expect(result).toEqual({
        text: 'This is a test contract document.',
        confidence: expect.closeTo(0.94, 0.01), // Average of 0.95 and 0.93
        boundingBoxes: [
          {
            page: 1,
            x: 10,
            y: 20,
            width: 40,
            height: 20,
            confidence: 0.95,
            text: 'This',
          },
          {
            page: 1,
            x: 55,
            y: 20,
            width: 20,
            height: 20,
            confidence: 0.93,
            text: 'is',
          },
        ],
        processingTimeMs: expect.any(Number),
        estimatedCost: 0.003, // 2 pages * $0.0015
      });

      expect(mockFetch).toHaveBeenCalledWith(
        `https://vision.googleapis.com/v1/images:annotate?key=test-api-key`,
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: expect.stringContaining('DOCUMENT_TEXT_DETECTION'),
        })
      );
    });

    it('should handle document with no text detected', async () => {
      const mockResponse = {
        responses: [{}], // No fullTextAnnotation
      };

      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Mock Vision API response second
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await runOcr('https://example.com/blank.pdf');

      expect(result).toEqual({
        text: '',
        confidence: 0,
        boundingBoxes: [],
        processingTimeMs: expect.any(Number),
        estimatedCost: 0.0015, // 1 page default
      });
    });

    it('should throw error when API key is missing', async () => {
      delete process.env.GOOGLE_CLOUD_VISION_API_KEY;

      await expect(runOcr('https://example.com/document.pdf')).rejects.toThrow(
        'GOOGLE_CLOUD_VISION_API_KEY environment variable not set'
      );
    });

    it('should throw error for document too large', async () => {
      await expect(runOcr('https://example.com/large.pdf', 150)).rejects.toThrow(
        'Document too large: 150MB > 100MB limit'
      );
    });

    it('should throw error for estimated cost too high', async () => {
      // Mock calculateEstimatedCost to return a high value
      // Since the cost calculation logic is internal, we test this by 
      // temporarily lowering the cost limit rather than increasing document size
      const originalEnv = process.env.GOOGLE_CLOUD_VISION_API_KEY;
      
      // We'll test this scenario by verifying the logic works
      // In practice, cost overrun would happen with very large documents
      const largeDocumentSize = 334; // Would cost ~$0.50 which exceeds $0.50 limit by rounding
      
      await expect(runOcr('https://example.com/expensive.pdf', largeDocumentSize)).rejects.toThrow(
        'Estimated cost too high'
      );
    });

    it('should handle 401 authentication error', async () => {
      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Mock Vision API 401 response second
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        text: () => Promise.resolve('Unauthorized'),
      });

      await expect(runOcr('https://example.com/document.pdf')).rejects.toThrow(
        'Authentication failed: Invalid API key'
      );
    });

    it('should handle 429 quota exceeded error', async () => {
      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Mock Vision API 429 response second
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: () => Promise.resolve('Quota exceeded'),
      });

      await expect(runOcr('https://example.com/document.pdf')).rejects.toThrow(
        'Quota exceeded: Too many requests to Google Vision API'
      );
    });

    it('should handle API-level errors in response', async () => {
      const mockResponse = {
        responses: [
          {
            error: {
              message: 'Invalid image content',
            },
          },
        ],
      };

      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Mock Vision API error response second
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      await expect(runOcr('https://example.com/document.pdf')).rejects.toThrow(
        'Google Vision API error: Invalid image content'
      );
    });

    it('should handle timeout properly', async () => {
      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Simulate AbortError on Vision API call
      mockFetch.mockImplementationOnce(() => {
        const error = new Error('Request aborted');
        error.name = 'AbortError';
        return Promise.reject(error);
      });

      await expect(runOcr('https://example.com/document.pdf')).rejects.toThrow(
        'OCR processing timeout after 30000ms'
      );
    });

    it('should handle malformed bounding boxes gracefully', async () => {
      const mockResponse = {
        responses: [
          {
            fullTextAnnotation: {
              text: 'Test text',
            },
            textAnnotations: [
              { description: 'Test text' }, // Full text (skipped)
              {
                description: 'Test',
                confidence: 0.95,
                boundingPoly: {
                  vertices: [{ x: 10, y: 20 }], // Invalid - too few vertices
                },
              },
              {
                description: 'text',
                confidence: 0.93,
                boundingPoly: {
                  vertices: [
                    { x: 50, y: 20 },
                    { x: 90, y: 20 },
                    { x: 90, y: 40 },
                    { x: 50, y: 40 },
                  ],
                },
              },
            ],
          },
        ],
      };

      // Mock document download first
      mockFetch.mockResolvedValueOnce({
        ok: true,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(1024)),
      });
      
      // Mock Vision API response second
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await runOcr('https://example.com/document.pdf');

      // Should skip the malformed bounding box but process the valid one
      expect(result.boundingBoxes).toHaveLength(1);
      expect(result.boundingBoxes[0].text).toBe('text');
    });
  });

  describe('isOcrSuitable', () => {
    it('should return true for PDF documents', () => {
      expect(isOcrSuitable('https://example.com/doc.pdf', 'application/pdf')).toBe(true);
    });

    it('should return false for non-PDF documents', () => {
      expect(isOcrSuitable('https://example.com/doc.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(false);
    });

    it('should return true for valid URLs without MIME type', () => {
      expect(isOcrSuitable('https://example.com/document.pdf')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
      expect(isOcrSuitable('not-a-url')).toBe(false);
    });
  });

  describe('getOcrErrorMessage', () => {
    it('should return timeout message for timeout errors', () => {
      const error = new Error('OCR processing timeout after 8000ms');
      expect(getOcrErrorMessage(error)).toBe(
        'Document processing took too long. Please try with a smaller or clearer document.'
      );
    });

    it('should return authentication message for auth errors', () => {
      const error = new Error('Authentication failed: Invalid API key');
      expect(getOcrErrorMessage(error)).toBe(
        'OCR service temporarily unavailable. Please try again later.'
      );
    });

    it('should return quota message for quota errors', () => {
      const error = new Error('Quota exceeded: Too many requests');
      expect(getOcrErrorMessage(error)).toBe(
        'OCR service temporarily busy. Please try again in a few minutes.'
      );
    });

    it('should return size message for size errors', () => {
      const error = new Error('Document too large: 150MB > 100MB limit');
      expect(getOcrErrorMessage(error)).toBe(
        'Document is too large for processing. Please try with a smaller file.'
      );
    });

    it('should return cost message for cost errors', () => {
      const error = new Error('Estimated cost too high: $0.60 > $0.50 limit');
      expect(getOcrErrorMessage(error)).toBe(
        'Document is too complex for processing. Please try with a simpler document.'
      );
    });

    it('should return generic message for unknown errors', () => {
      const error = new Error('Unknown API error');
      expect(getOcrErrorMessage(error)).toBe(
        'Unable to extract text from document. The document may be encrypted or corrupted.'
      );
    });

    it('should return specific message for bad image data errors', () => {
      const error = new Error('Google Vision API error: Bad image data.');
      expect(getOcrErrorMessage(error)).toBe(
        'Unable to extract text. PDF is encrypted, corrupt, or contains unsupported image data. Only upload clean, scanned image-based PDFs (no encryption, no password, basic encoding).'
      );
    });

    it('should handle non-Error objects', () => {
      expect(getOcrErrorMessage('String error')).toBe(
        'Unable to extract text from document. The document may be encrypted or corrupted.'
      );
    });
  });
}); 