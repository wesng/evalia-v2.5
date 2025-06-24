import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextRequest, NextResponse } from 'next/server';
import { parsePDFWithFallback } from '@repo/ai';
import { parseDOCXWithFallback } from '@repo/ai/docx-parser';
import { cacheDocumentContent, DocumentCacheEntry } from '../../../lib/document-cache';
import { requireAuthentication, AuthContext } from '../../../lib/auth-utils';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();
  console.log('[Webhook] Received request body:', body);

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname: string) => {
        console.log('[Webhook] onBeforeGenerateToken started', { pathname });
        const authResult = await requireAuthentication(request, { requireOrganization: true });

        if (!authResult.success) {
            console.error('[Webhook] Authentication failed in onBeforeGenerateToken');
            throw new Error('Not authenticated');
        }
        
        console.log('[Webhook] onBeforeGenerateToken authentication successful');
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

    console.log('[Webhook] handleUpload call successful, returning response.');
    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error('[Webhook] Error in handleUpload:', error);
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 },
    );
  }
}

export async function processDocumentInBackground(documentId: string, documentUrl: string, pathname: string, authContext: AuthContext): Promise<Partial<DocumentCacheEntry>> {
    let fileName: string = pathname.split('/').pop() ?? 'unknown';
    // Normalize filename by stripping random suffixes before extension (e.g. "contract-abc123XYZ.pdf")
    fileName = fileName.replace(/-([A-Za-z0-9]{10,})(\.(pdf|docx|doc))$/, '.$3');

    try {
        console.log(`[Webhook] Starting background processing for ${documentUrl}`);

        // Choose parser based on file extension
        const ext = fileName.split('.').pop()?.toLowerCase();

        const parseResult =
          ext === 'pdf'
            ? await parsePDFWithFallback(documentUrl)
            : await parseDOCXWithFallback(documentUrl);

        if (parseResult.source === 'fallback') {
          const errorMsg = `${ext?.toUpperCase()} parsing failed for ${documentUrl}: ${parseResult.text}`;
          console.error(errorMsg);
          throw new Error(errorMsg);
        }

        console.log(`[Webhook] Document parsed. Source: ${parseResult.source}, Characters: ${parseResult.text.length}`);

        const cachedEntry = await cacheDocumentContent(
          {
            documentId: documentId,
            fileName: fileName,
            documentUrl,
            parsedText: parseResult.text,
            pages: parseResult.pages,
            characters: parseResult.text.length,
            parseSource: parseResult.source,
          },
          authContext,
        );

        if (!cachedEntry) {
            throw new Error("Failed to cache document after processing.");
        }

        console.log(`[Webhook] Processing complete for ${documentUrl}. Document ID: ${documentId}`);
        return {
          documentId: cachedEntry.documentId,
          fileName: cachedEntry.fileName,
        };

    } catch (error) {
        console.error(`[Webhook] Error processing document ${documentUrl}`, error);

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
            authContext,
          );
        } catch (cacheError) {
          console.error('[Webhook] Failed to write error cache entry', cacheError);
        }

        // Re-throw so upstream handler logs remain consistent
        throw error;
    }
} 