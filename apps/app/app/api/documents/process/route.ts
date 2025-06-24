import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { processDocumentInBackground } from '../upload/upload-token/route';
import { requireAuthentication, createAuthErrorResponse } from '../../lib/auth-utils';
import { handleError } from '../../lib/error-handling';

const ProcessRequestSchema = z.object({
  url: z.string().url(),
  pathname: z.string(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireAuthentication(request, { requireOrganization: true });
  if (!authResult.success) {
    return createAuthErrorResponse(authResult.error, authResult.status);
  }
  const { context: authContext } = authResult;

  try {
    const body = await request.json();
    const { url, pathname } = ProcessRequestSchema.parse(body);
    
    // Generate the ID upfront to return to the client for polling
    const documentId = randomUUID();

    // Kick off the background processing, but don't wait for it.
    processDocumentInBackground(documentId, url, pathname, authContext).catch((error: Error) => {
        console.error(`[DocumentProcess] Processing failed for ${pathname}:`, error.message);
    });

    return NextResponse.json({ success: true, documentId });
  } catch (error) {
    return handleError(error, authContext, '/api/documents/process');
  }
} 