import { auth, currentUser } from '@repo/auth/server';
import { authenticate } from '@repo/collaboration/auth';
import { createRateLimiter, slidingWindow } from '@repo/rate-limit';
import type { NextRequest } from 'next/server';
import { apiConfig } from '../../config';
import {
  ErrorType,
  createErrorResponse,
  handleError,
} from '../../lib/error-handling';

const COLORS = [
  'var(--color-red-500)',
  'var(--color-orange-500)',
  'var(--color-amber-500)',
  'var(--color-yellow-500)',
  'var(--color-lime-500)',
  'var(--color-green-500)',
  'var(--color-emerald-500)',
  'var(--color-teal-500)',
  'var(--color-cyan-500)',
  'var(--color-sky-500)',
  'var(--color-blue-500)',
  'var(--color-indigo-500)',
  'var(--color-violet-500)',
  'var(--color-purple-500)',
  'var(--color-fuchsia-500)',
  'var(--color-pink-500)',
  'var(--color-rose-500)',
];

interface CollaborationAuthRequest {
  room: string;
  userId: string;
}

// Enterprise rate limiting - 10 requests per minute for collaboration auth
const collaborationAuthRateLimiter = createRateLimiter({
  limiter: slidingWindow(10, '60 s'),
  prefix: 'collaboration-auth-api',
});

export const POST = async (request: NextRequest) => {
  try {
    // Validate authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return createErrorResponse(
        ErrorType.AUTHENTICATION_ERROR,
        'Authorization header is required for collaboration access'
      );
    }

    // Parse and validate request body
    let body: CollaborationAuthRequest;
    try {
      body = await request.json();
    } catch (_parseError) {
      return createErrorResponse(
        ErrorType.VALIDATION_ERROR,
        'Invalid JSON in request body'
      );
    }

    // Validate required parameters
    if (!body.room) {
      return createErrorResponse(
        ErrorType.VALIDATION_ERROR,
        'Room parameter is required for collaboration'
      );
    }

    if (!body.userId) {
      return createErrorResponse(
        ErrorType.VALIDATION_ERROR,
        'UserId parameter is required for collaboration'
      );
    }

    // Get authenticated user and organization context
    const user = await currentUser();
    const { orgId } = await auth();

    if (!user || !orgId) {
      return createErrorResponse(
        ErrorType.AUTHENTICATION_ERROR,
        'Authentication failed: invalid session'
      );
    }

    // Enterprise rate limiting check
    if (apiConfig.enableRateLimiting) {
      const clientIp =
        request.headers.get('x-forwarded-for')?.split(',')[0] ||
        request.headers.get('x-real-ip') ||
        user.id;
      const rateLimitResult =
        await collaborationAuthRateLimiter.limit(clientIp);

      if (!rateLimitResult.success) {
        return createErrorResponse(
          ErrorType.RATE_LIMIT_ERROR,
          'Rate limit exceeded. Please wait before making another request.',
          {
            headers: {
              'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
              'X-RateLimit-Reset': rateLimitResult.reset.toString(),
              'Retry-After': Math.ceil(
                (rateLimitResult.reset - Date.now()) / 1000
              ).toString(),
            },
          }
        );
      }
    }

    // SECURITY FIX: Validate userId parameter matches authenticated user
    if (body.userId !== user.id) {
      return createErrorResponse(
        ErrorType.AUTHORIZATION_ERROR,
        'UserId parameter must match authenticated user'
      );
    }

    // Authenticate collaboration request with enterprise context
    // Note: Room access is controlled by org-level permissions in Liveblocks
    const authResult = await authenticate({
      userId: user.id,
      orgId,
      userInfo: {
        name:
          user.fullName ??
          user.emailAddresses.at(0)?.emailAddress ??
          'Unknown User',
        avatar: user.imageUrl ?? undefined,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      },
    });

    // Handle Liveblocks authentication response
    if (authResult.status === 200) {
      // Successful authentication - return collaboration success format
      const authBody = await authResult.text();

      // Return success response in expected collaboration format
      return new Response(
        JSON.stringify({
          status: 'allow',
          userId: user.id,
          userInfo: {
            name:
              user.fullName ??
              user.emailAddresses.at(0)?.emailAddress ??
              'Unknown User',
            avatar: user.imageUrl ?? undefined,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
          },
          // Include the Liveblocks token for client-side usage
          token: authBody,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        status: 'deny',
        reason: 'insufficient_permissions',
        userId: user.id,
      }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    // Use standardized error handling with automatic classification
    return handleError(error, undefined, '/api/collaboration/auth');
  }
};
