/**
 * Cache Invalidation API Endpoint
 * Allows manual invalidation of document cache entries
 */

import { NextRequest } from 'next/server';
import { z } from 'zod';
import { 
  requireAuthentication, 
  createAuthErrorResponse, 
  addCorrelationHeaders, 
  logAPIRequest 
} from '../lib/auth-utils';
import { invalidateDocumentCache } from '../lib/document-cache';

const INVALIDATION_REQUEST_SCHEMA = z.object({
  documentId: z.string().min(1, 'Document ID is required'),
});

export async function POST(request: NextRequest) {
  // 1. CRITICAL: Authenticate user and extract context
  const authResult = await requireAuthentication(request, {
    requireOrganization: true,
    logSecurityEvents: true, // Cache invalidation is a security-relevant operation
  });

  if (!authResult.success) {
    return createAuthErrorResponse(authResult.error, authResult.status);
  }

  const { context: authContext } = authResult;

  try {
    // Log API request for audit trail
    logAPIRequest(authContext, '/api/cache-invalidate');

    // Parse and validate request body
    const body = await request.json();
    const validation = INVALIDATION_REQUEST_SCHEMA.safeParse(body);

    if (!validation.success) {
      const fieldErrors = validation.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      const response = new Response(JSON.stringify({ 
        error: `Invalid request format: ${fieldErrors}`,
        type: 'validation_error',
        correlationId: authContext.correlationId,
      }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
      return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);
    }

    const { documentId } = validation.data;

    console.log('[CacheInvalidate] Invalidating document cache', {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
      documentId,
    });

    // Invalidate the cache entry
    const invalidated = await invalidateDocumentCache(documentId, authContext);

    console.log('[CacheInvalidate] Cache invalidation result', {
      correlationId: authContext.correlationId,
      documentId,
      invalidated,
    });

    const response = new Response(JSON.stringify({
      success: true,
      invalidated,
      documentId,
      message: invalidated 
        ? 'Document cache successfully invalidated' 
        : 'No cache entry found for document',
      correlationId: authContext.correlationId,
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

    // Add correlation headers for request tracing
    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);

  } catch (error) {
    console.error('[CacheInvalidate] Failed to invalidate cache:', error, {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
    });

    // Handle validation errors specifically
    if (error instanceof z.ZodError) {
      const fieldErrors = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      const response = new Response(JSON.stringify({ 
        error: `Invalid request format: ${fieldErrors}`,
        type: 'validation_error',
        correlationId: authContext.correlationId,
      }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
      return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    const response = new Response(JSON.stringify({ 
      error: `Cache invalidation failed: ${errorMessage}`,
      correlationId: authContext.correlationId,
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });

    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);
  }
} 