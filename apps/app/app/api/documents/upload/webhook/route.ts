import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { parsePDFWithFallback } from '@repo/ai';
import { storage } from '@repo/storage';
import { randomUUID } from 'crypto';
import { database } from '@repo/database';
import { cacheDocumentContent } from '../../../lib/document-cache';
import { requireAuthentication, createAuthErrorResponse, AuthContext } from '../../../lib/auth-utils';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname: string) => {
        const authResult = await requireAuthentication(request, { requireOrganization: true });
        if (!authResult.success) {
            throw new Error('Not authenticated');
        }

        return {
          allowedContentTypes: ['application/pdf'],
          tokenPayload: JSON.stringify({
            authContext: authResult.context,
          }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        console.log('File upload completed', blob.pathname);
        const { authContext } = JSON.parse(tokenPayload) as { authContext: AuthContext };
        
        processDocumentInBackground(blob.url, blob.pathname, authContext);
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 },
    );
  }
}


async function processDocumentInBackground(documentUrl: string, pathname: string, authContext: AuthContext) {
    try {
        console.log(`[Webhook] Starting background processing for ${documentUrl}`);

        const newDocumentId = randomUUID();
        const fileName = pathname.split('/').pop() ?? 'unknown.pdf';

        // 1. Parse PDF
        const pdfResult = await parsePDFWithFallback(documentUrl);
        if (pdfResult.source === 'fallback') {
            console.error(`[Webhook] PDF parsing failed for ${documentUrl}: ${pdfResult.text}`);
            return;
        }

        console.log(`[Webhook] PDF parsed. Source: ${pdfResult.source}, Characters: ${pdfResult.text.length}`);

        // 2. Cache the parsed content
        await cacheDocumentContent(
          {
            documentId: newDocumentId,
            fileName: fileName,
            documentUrl,
            parsedText: pdfResult.text,
            pages: pdfResult.pages,
            characters: pdfResult.text.length,
            parseSource: pdfResult.source,
          },
          authContext
        );

        console.log(`[Webhook] Processing complete for ${documentUrl}. Document ID: ${newDocumentId}`);

    } catch (error) {
        console.error(`[Webhook] Error processing document ${documentUrl}`, error);
    }
} 