/**
 * OCR Parser using Google Cloud Vision API
 * 
 * This module provides OCR capabilities for scanned documents,
 * specifically targeting contract PDFs with high accuracy requirements.
 */

export interface BoundingBox {
  page: number;
  x: number;        // Absolute pixels from PDF top-left
  y: number;        // Absolute pixels from PDF top-left  
  width: number;    // Pixels
  height: number;   // Pixels
  confidence: number;
  text: string;
}

export interface OcrResult {
  text: string;
  confidence: number;
  boundingBoxes: BoundingBox[];
  processingTimeMs: number;
  estimatedCost: number;
}

export interface OcrError {
  code: 'API_ERROR' | 'TIMEOUT' | 'INVALID_DOCUMENT' | 'QUOTA_EXCEEDED' | 'AUTH_ERROR';
  message: string;
  originalError?: unknown;
}

// Performance and cost limits
const OCR_LIMITS = {
  MAX_PROCESSING_TIME_MS: 30000, // 30s - safe in background worker context
  MAX_COST_PER_DOCUMENT_USD: 0.50, // Increased for large documents like SOC2 reports
  MAX_DOCUMENT_SIZE_MB: 100, // Reasonable limit for business documents (SOC2, contracts)
  GOOGLE_VISION_COST_PER_PAGE: 0.0015, // Current pricing
} as const;

/**
 * Convert Google Vision API response to our standardized bounding box format
 */
function convertGoogleVisionBounds(
  page: number,
  bounds: any,
  text: string,
  confidence: number
): BoundingBox {
  // Google Vision returns vertices as { x: number, y: number }[]
  const vertices = bounds?.vertices || [];
  
  if (vertices.length < 4) {
    throw new Error('Invalid bounding box: insufficient vertices');
  }

  // Calculate bounding rectangle from vertices
  const xCoords = vertices.map((v: any) => v.x || 0);
  const yCoords = vertices.map((v: any) => v.y || 0);
  
  const x = Math.min(...xCoords);
  const y = Math.min(...yCoords);
  const width = Math.max(...xCoords) - x;
  const height = Math.max(...yCoords) - y;

  return {
    page,
    x,
    y,
    width,
    height,
    confidence,
    text: text.trim(),
  };
}

/**
 * Calculate estimated cost for Google Cloud Vision API call
 */
function calculateEstimatedCost(documentSizeMB: number): number {
  // Rough estimate: assume ~1 page per MB, could be more sophisticated
  const estimatedPages = Math.ceil(documentSizeMB);
  return estimatedPages * OCR_LIMITS.GOOGLE_VISION_COST_PER_PAGE;
}

/**
 * Main OCR function using Google Cloud Vision API
 * 
 * @param documentUrl - URL to the document in Vercel Blob storage
 * @param documentSizeMB - Size of document for cost estimation
 * @returns OCR result with text, bounding boxes, and metrics
 */
export async function runOcr(
  documentUrl: string,
  documentSizeMB: number = 1
): Promise<OcrResult> {
  const startTime = Date.now();
  
  // Pre-flight validations - check cost first since it's the primary concern
  const estimatedCost = calculateEstimatedCost(documentSizeMB);
  if (estimatedCost > OCR_LIMITS.MAX_COST_PER_DOCUMENT_USD) {
    throw new Error(`Estimated cost too high: $${estimatedCost} > $${OCR_LIMITS.MAX_COST_PER_DOCUMENT_USD} limit`);
  }

  if (documentSizeMB > OCR_LIMITS.MAX_DOCUMENT_SIZE_MB) {
    throw new Error(`Document too large: ${documentSizeMB}MB > ${OCR_LIMITS.MAX_DOCUMENT_SIZE_MB}MB limit`);
  }

  const apiKey = process.env.GOOGLE_CLOUD_VISION_API_KEY;
  if (!apiKey) {
    throw new Error('GOOGLE_CLOUD_VISION_API_KEY environment variable not set');
  }

  try {
    // Create abort controller for timeout handling
    const abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      abortController.abort();
    }, OCR_LIMITS.MAX_PROCESSING_TIME_MS);

    // First, download the document and convert to base64
    const documentResponse = await fetch(documentUrl);
    if (!documentResponse.ok) {
      throw new Error(`Failed to download document: ${documentResponse.statusText}`);
    }
    
    const documentBuffer = await documentResponse.arrayBuffer();
    const base64Content = Buffer.from(documentBuffer).toString('base64');

    // Call Google Cloud Vision API with API key in URL and base64 content
    const response = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: abortController.signal,
        body: JSON.stringify({
          requests: [
            {
              image: {
                content: base64Content,
              },
              features: [
                {
                  type: 'DOCUMENT_TEXT_DETECTION',
                  maxResults: 1,
                },
              ],
            },
          ],
        }),
      }
    );

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      
      if (response.status === 401) {
        throw new Error('Authentication failed: Invalid API key');
      }
      if (response.status === 429) {
        throw new Error('Quota exceeded: Too many requests to Google Vision API');
      }
      
      throw new Error(`Google Vision API error: ${response.status} ${errorText}`);
    }

    const result = await response.json();
    
    // Check for API-level errors
    if (result.responses?.[0]?.error) {
      const apiError = result.responses[0].error;
      throw new Error(`Google Vision API error: ${apiError.message || 'Unknown error'}`);
    }

    const fullTextAnnotation = result.responses?.[0]?.fullTextAnnotation;
    if (!fullTextAnnotation) {
      // No text detected - this could be a blank page or image-only content
      return {
        text: '',
        confidence: 0,
        boundingBoxes: [],
        processingTimeMs: Date.now() - startTime,
        estimatedCost,
      };
    }

    // Extract main text
    const text = fullTextAnnotation.text || '';
    
    // Calculate overall confidence from text annotations
    const textAnnotations = result.responses[0].textAnnotations || [];
    const confidenceSum = textAnnotations.reduce(
      (sum: number, annotation: any) => sum + (annotation.confidence || 0.95),
      0
    );
    const avgConfidence = textAnnotations.length > 0 
      ? confidenceSum / textAnnotations.length 
      : 0.95; // Default high confidence for document text detection

    // Convert word-level annotations to bounding boxes
    const boundingBoxes: BoundingBox[] = [];
    
    // Process text annotations (skip first one as it's the full text)
    textAnnotations.slice(1).forEach((annotation: any, index: number) => {
      if (annotation.boundingPoly?.vertices && annotation.description) {
        try {
          const boundingBox = convertGoogleVisionBounds(
            1, // Assume single page for now - TODO: handle multi-page
            annotation.boundingPoly,
            annotation.description,
            annotation.confidence || avgConfidence
          );
          boundingBoxes.push(boundingBox);
        } catch (error) {
          console.warn(`Failed to convert bounding box ${index}:`, error);
          // Continue processing other boxes
        }
      }
    });

    const processingTimeMs = Date.now() - startTime;
    
    return {
      text,
      confidence: avgConfidence,
      boundingBoxes,
      processingTimeMs,
      estimatedCost,
    };

  } catch (error) {
    const processingTimeMs = Date.now() - startTime;
    
    // Handle specific error types
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error(`OCR processing timeout after ${OCR_LIMITS.MAX_PROCESSING_TIME_MS}ms`);
      }
      
      // Re-throw with context
      throw new Error(`OCR processing failed: ${error.message}`);
    }
    
    throw new Error(`OCR processing failed: Unknown error`);
  }
}

/**
 * Validate that a document is suitable for OCR processing
 * 
 * @param documentUrl - URL to validate
 * @param mimeType - Document MIME type
 * @returns true if document can be processed
 */
export function isOcrSuitable(documentUrl: string, mimeType?: string): boolean {
  // For now, only support PDFs
  if (mimeType && !mimeType.includes('pdf')) {
    return false;
  }
  
  // Check URL format
  try {
    new URL(documentUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get human-readable error message for OCR failures
 */
export function getOcrErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('timeout')) {
      return 'Document processing took too long. Please try with a smaller or clearer document.';
    }
    if (error.message.includes('Authentication failed')) {
      return 'OCR service temporarily unavailable. Please try again later.';
    }
    if (error.message.includes('Quota exceeded')) {
      return 'OCR service temporarily busy. Please try again in a few minutes.';
    }
    if (error.message.includes('too large')) {
      return 'Document is too large for processing. Please try with a smaller file.';
    }
    if (error.message.includes('cost too high')) {
      return 'Document is too complex for processing. Please try with a simpler document.';
    }
    if (error.message.includes('Bad image data') || error.message.includes('Invalid image')) {
      return 'Unable to extract text. PDF is encrypted, corrupt, or contains unsupported image data. Only upload clean, scanned image-based PDFs (no encryption, no password, basic encoding).';
    }
  }
  
  return 'Unable to extract text from document. The document may be encrypted or corrupted.';
} 