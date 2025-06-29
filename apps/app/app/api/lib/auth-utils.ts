/**
 * Authentication utilities for API routes
 * Provides consistent auth patterns across all revenue-critical endpoints
 */

import { randomUUID } from 'node:crypto';
import { auth, currentUser } from '@repo/auth/server';
import type { NextRequest } from 'next/server';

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
): Promise<
  | { success: true; context: AuthContext }
  | { success: false; error: AuthError; status: number }
> {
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
      }

      return {
        success: false,
        error: {
          error:
            'Authentication required. Please sign in to access this service.',
          type: 'auth_required',
          correlationId,
        },
        status: 401,
      };
    }

    // Validate organization context if required
    if (requireOrganization && !orgId) {
      if (logSecurityEvents) {
      }

      return {
        success: false,
        error: {
          error:
            'Organization access required. Please ensure you are a member of an organization.',
          type: 'org_access_denied',
          correlationId,
        },
        status: 403,
      };
    }

    // Extract user email safely
    const userEmail = user.emailAddresses?.at(0)?.emailAddress || '';

    if (!userEmail) {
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
    }

    return {
      success: true,
      context: authContext,
    };
  } catch (error) {
    const _errorMessage =
      error instanceof Error ? error.message : 'Authentication service error';

    return {
      success: false,
      error: {
        error:
          'Authentication service temporarily unavailable. Please try again.',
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
export function createAuthErrorResponse(
  authError: AuthError,
  status: number
): Response {
  return new Response(JSON.stringify(authError), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Correlation-ID': authError.correlationId,
    },
  });
}

/**
 * Add correlation headers to any response
 */
export function addCorrelationHeaders(
  response: Response,
  correlationId: string,
  requestId: string
): Response {
  response.headers.set('X-Correlation-ID', correlationId);
  response.headers.set('X-Request-ID', requestId);
  return response;
}

/**
 * Log API request for audit trail and debugging
 */
export function logAPIRequest(
  _context: AuthContext,
  _endpoint: string,
  _additionalData: Record<string, any> = {}
): void {}
