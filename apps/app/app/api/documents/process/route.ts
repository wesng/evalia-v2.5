import { randomUUID } from 'node:crypto';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createAuthErrorResponse,
  requireAuthentication,
} from '../../lib/auth-utils';
import { handleError } from '../../lib/error-handling';
import { processDocumentInBackground } from '../upload/upload-token/route';

const ProcessRequestSchema = z.object({
  url: z.string().url(),
  pathname: z.string(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireAuthentication(request, {
    requireOrganization: true,
  });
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
    processDocumentInBackground(documentId, url, pathname, authContext).catch(
      (_error: Error) => {}
    );

    return NextResponse.json({ success: true, documentId });
  } catch (error) {
    return handleError(error, authContext, '/api/documents/process');
  }
}
