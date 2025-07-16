import { parsePDFWithFallback } from '@repo/ai';
import { parseDOCXWithFallback } from '@repo/ai/lib/docx-parser';
import { runOcr, isOcrSuitable, getOcrErrorMessage, type BoundingBox } from '@repo/ai/lib/ocr-parser';
// import { isOCRSpikeEnabled } from '@repo/feature-flags';
import { handleUpload } from '@vercel/blob/client';
import { type NextRequest, NextResponse } from 'next/server';
import {
  type AuthContext,
  requireAuthentication,
} from '../../../lib/auth-utils';
import {
  type DocumentCacheEntry,
  cacheDocumentContent,
} from '../../../lib/document-cache';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (_pathname: string) => {
        const authResult = await requireAuthentication(request, {
          requireOrganization: true,
        });

        if (!authResult.success) {
          throw new Error('Not authenticated');
        }
        return {
          allowedContentTypes: [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
          ],
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            authContext: authResult.context,
          }),
        };
      },
      onUploadCompleted: async () => {
        // This is now handled by a separate client-side call to /api/documents/process
        // We leave this empty to satisfy the type signature.
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}

export async function processDocumentInBackground(
  documentId: string,
  documentUrl: string,
  pathname: string,
  authContext: AuthContext
): Promise<Partial<DocumentCacheEntry>> {
  let fileName: string = pathname.split('/').pop() ?? 'unknown';
  // Normalize filename by stripping random suffixes before extension (e.g. "contract-abc123XYZ.pdf")
  fileName = fileName.replace(/-([A-Za-z0-9]{10,})(\.(pdf|docx|doc))$/, '.$3');

  try {
    // Choose parser based on file extension
    const ext = fileName.split('.').pop()?.toLowerCase();

    const parseResult =
      ext === 'pdf'
        ? await parsePDFWithFallback(documentUrl)
        : await parseDOCXWithFallback(documentUrl);

    // Check if we should attempt OCR when PDF parsing falls back
    let ocrResult = null;
    let finalParseSource = parseResult.source;
    let finalText = parseResult.text;

    const isOCREnabled = true; // Temporarily enabled for OCR spike testing
    
    if (parseResult.source === 'fallback' && 
        ext === 'pdf' && 
        isOCREnabled &&
        isOcrSuitable(documentUrl, 'application/pdf')) {
      
      try {
        // Get actual document size for cost/timeout estimation
        const sizeResponse = await fetch(documentUrl, { method: 'HEAD' });
        const contentLength = sizeResponse.headers.get('content-length');
        const documentSizeMB = contentLength ? parseInt(contentLength) / (1024 * 1024) : 1;
        
        console.info('Starting OCR processing', {
          documentId,
          fileName,
          documentSizeMB: documentSizeMB.toFixed(2),
          documentUrl: documentUrl.substring(0, 50) + '...',
        });
        
        ocrResult = await runOcr(documentUrl, documentSizeMB);
        
        if (ocrResult.text.trim()) {
          finalText = ocrResult.text;
          finalParseSource = 'ocr' as any; // Extend parseSource type for OCR
          
          console.info('OCR processing successful', {
            documentId,
            fileName,
            confidence: ocrResult.confidence,
            processingTimeMs: ocrResult.processingTimeMs,
            textLength: ocrResult.text.length,
            boundingBoxCount: ocrResult.boundingBoxes.length,
            estimatedCost: ocrResult.estimatedCost,
          });
        }
      } catch (ocrError) {
        // OCR failed - log error but continue with fallback behavior
        console.warn('OCR processing failed, falling back to error state', {
          documentId,
          fileName,
          error: ocrError instanceof Error ? ocrError.message : 'Unknown OCR error',
          userFriendlyMessage: getOcrErrorMessage(ocrError),
        });
        
        // Keep fallback behavior for now
        finalParseSource = 'fallback';
      }
    }

    // If we still have fallback (no OCR or OCR failed), treat as error
    if (finalParseSource === 'fallback') {
      const errorMsg = `${ext?.toUpperCase()} parsing failed for ${documentUrl}: ${parseResult.text}`;
      throw new Error(errorMsg);
    }

    const cachedEntry = await cacheDocumentContent(
      {
        documentId: documentId,
        fileName: fileName,
        documentUrl,
        parsedText: finalText,
        pages: parseResult.pages,
        characters: finalText.length,
        parseSource: finalParseSource,
        // OCR-specific fields
        ocrText: ocrResult?.text,
        ocrConfidence: ocrResult?.confidence,
        ocrBoundingBoxes: ocrResult?.boundingBoxes ? JSON.stringify(ocrResult.boundingBoxes) : undefined,
        ocrProcessingTimeMs: ocrResult?.processingTimeMs,
        ocrCost: ocrResult?.estimatedCost,
      },
      authContext
    );

    if (!cachedEntry) {
      throw new Error('Failed to cache document after processing.');
    }
    return {
      documentId: cachedEntry.documentId,
      fileName: cachedEntry.fileName,
    };
  } catch (error) {
    // Store a failure marker in cache so the status endpoint can surface the error
    try {
      await cacheDocumentContent(
        {
          documentId,
          fileName,
          documentUrl,
          parsedText: '',
          pages: 0,
          characters: 0,
          parseSource: 'error',
        },
        authContext
      );
    } catch (_cacheError) {}

    // Re-throw so upstream handler logs remain consistent
    throw error;
  }
}
