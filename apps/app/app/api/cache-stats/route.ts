/**
 * Cache Statistics API Endpoint
 * Provides analytics on document cache performance for monitoring
 */

import { NextRequest } from 'next/server';
import { 
  requireAuthentication, 
  createAuthErrorResponse, 
  addCorrelationHeaders, 
  logAPIRequest 
} from '../lib/auth-utils';
import { getCacheStatistics } from '../lib/document-cache';

export async function GET(request: NextRequest) {
  // 1. CRITICAL: Authenticate user and extract context
  const authResult = await requireAuthentication(request, {
    requireOrganization: true,
    logSecurityEvents: false, // Stats endpoint doesn't need security logging
  });

  if (!authResult.success) {
    return createAuthErrorResponse(authResult.error, authResult.status);
  }

  const { context: authContext } = authResult;

  try {
    // Log API request for audit trail
    logAPIRequest(authContext, '/api/cache-stats');

    // Get cache statistics for the organization
    const stats = await getCacheStatistics(authContext);

    console.log('[CacheStats] Retrieved cache statistics', {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
      totalDocuments: stats.totalDocuments,
      totalCacheHits: stats.totalCacheHits,
    });

    const response = new Response(JSON.stringify({
      success: true,
      organizationId: authContext.orgId,
      statistics: stats,
      correlationId: authContext.correlationId,
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

    // Add correlation headers for request tracing
    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);

  } catch (error) {
    console.error('[CacheStats] Failed to retrieve cache statistics:', error, {
      correlationId: authContext.correlationId,
      userId: authContext.user.id,
      organizationId: authContext.orgId,
    });

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    
    const response = new Response(JSON.stringify({ 
      error: `Failed to retrieve cache statistics: ${errorMessage}`,
      correlationId: authContext.correlationId,
    }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });

    return addCorrelationHeaders(response, authContext.correlationId, authContext.requestId);
  }
} 