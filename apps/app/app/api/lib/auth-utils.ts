/**
 * Authentication utilities for API routes
 * Provides consistent auth patterns across all revenue-critical endpoints
 */

import { auth, currentUser } from '@repo/auth/server';
import { NextRequest } from 'next/server';
import { randomUUID } from 'crypto';

export interface AuthContext {
  user: {
    id: string;
    email: string;
    fullName: string | null;
    imageUrl: string | null;
    organizationId: string;
  };
  orgId: string;
  correlationId: string;
  requestId: string;
}

export interface AuthError {
  error: string;
  type: 'auth_required' | 'invalid_session' | 'org_access_denied';
  correlationId: string;
}

/**
 * Enterprise-grade authentication middleware for API routes
 * Extracts user context, validates organization access, and generates correlation IDs
 */
export async function requireAuthentication(
  request: NextRequest,
  options: {
    requireOrganization?: boolean;
    logSecurityEvents?: boolean;
  } = {}
): Promise<{ success: true; context: AuthContext } | { success: false; error: AuthError; status: number }> {
  const { requireOrganization = true, logSecurityEvents = true } = options;
  
  // Generate correlation and request IDs for tracing
  const correlationId = request.headers.get('x-correlation-id') || randomUUID();
  const requestId = request.headers.get('x-request-id') || randomUUID();
  
  try {
    // Extract user from Clerk authentication
    const user = await currentUser();
    const { orgId } = await auth();

    // Validate user session
    if (!user) {
      if (logSecurityEvents) {
        console.log('[AUTH_SECURITY] Authentication required', {
          correlationId,
          requestId,
          endpoint: new URL(request.url).pathname,
          ipAddress: request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
          timestamp: new Date().toISOString(),
        });
      }

      return {
        success: false,
        error: {
          error: 'Authentication required. Please sign in to access this service.',
          type: 'auth_required',
          correlationId,
        },
        status: 401,
      };
    }

    // Validate organization context if required
    if (requireOrganization && !orgId) {
      if (logSecurityEvents) {
        console.log('[AUTH_SECURITY] Organization access required', {
          correlationId,
          requestId,
          userId: user.id,
          endpoint: new URL(request.url).pathname,
          timestamp: new Date().toISOString(),
        });
      }

      return {
        success: false,
        error: {
          error: 'Organization access required. Please ensure you are a member of an organization.',
          type: 'org_access_denied',
          correlationId,
        },
        status: 403,
      };
    }

    // Extract user email safely
    const userEmail = user.emailAddresses?.at(0)?.emailAddress || '';
    
    if (!userEmail) {
      console.warn('[AUTH_SECURITY] User missing email address', {
        correlationId,
        userId: user.id,
        timestamp: new Date().toISOString(),
      });
    }

    // Build auth context
    const authContext: AuthContext = {
      user: {
        id: user.id,
        email: userEmail,
        fullName: user.fullName,
        imageUrl: user.imageUrl,
        organizationId: orgId || '',
      },
      orgId: orgId || '',
      correlationId,
      requestId,
    };

    // Log successful authentication for audit trail
    if (logSecurityEvents) {
      console.log('[AUTH_SUCCESS] User authenticated', {
        correlationId,
        requestId,
        userId: user.id,
        organizationId: orgId,
        endpoint: new URL(request.url).pathname,
        timestamp: new Date().toISOString(),
      });
    }

    return {
      success: true,
      context: authContext,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Authentication service error';
    
    console.error('[AUTH_ERROR] Authentication failed', {
      correlationId,
      requestId,
      error: errorMessage,
      endpoint: new URL(request.url).pathname,
      timestamp: new Date().toISOString(),
    });

    return {
      success: false,
      error: {
        error: 'Authentication service temporarily unavailable. Please try again.',
        type: 'invalid_session',
        correlationId,
      },
      status: 500,
    };
  }
}

/**
 * Create standardized authentication error response
 */
export function createAuthErrorResponse(authError: AuthError, status: number): Response {
  return new Response(
    JSON.stringify(authError),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Correlation-ID': authError.correlationId,
      },
    }
  );
}

/**
 * Add correlation headers to any response
 */
export function addCorrelationHeaders(response: Response, correlationId: string, requestId: string): Response {
  response.headers.set('X-Correlation-ID', correlationId);
  response.headers.set('X-Request-ID', requestId);
  return response;
}

/**
 * Log API request for audit trail and debugging
 */
export function logAPIRequest(
  context: AuthContext,
  endpoint: string,
  additionalData: Record<string, any> = {}
): void {
  console.log('[API_REQUEST]', {
    correlationId: context.correlationId,
    requestId: context.requestId,
    userId: context.user.id,
    organizationId: context.orgId,
    endpoint,
    timestamp: new Date().toISOString(),
    ...additionalData,
  });
} 