import { database } from '@repo/database';
import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createAuthErrorResponse,
  requireAuthentication,
} from '../../lib/auth-utils';
import { handleError } from '../../lib/error-handling';

const StatusRequestSchema = z.object({
  documentId: z.string().uuid(),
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
    const { documentId } = StatusRequestSchema.parse(body);

    const cachedDocument = await database.documentCache.findFirst({
      where: {
        documentId: documentId,
        organizationId: authContext.orgId,
      },
    });

    if (cachedDocument) {
      if (cachedDocument.parseSource === 'error') {
        return NextResponse.json({
          status: 'error',
          message: 'Document processing failed.',
        });
      }
      return NextResponse.json({
        status: 'ready',
        document: {
          documentId: cachedDocument.documentId,
          fileName: cachedDocument.fileName,
          documentUrl: cachedDocument.documentUrl,
          pages: cachedDocument.pages,
          characters: cachedDocument.characters,
        },
      });
    }
    return NextResponse.json({ status: 'processing' });
  } catch (error) {
    return handleError(error, authContext, '/api/documents/status');
  }
}
