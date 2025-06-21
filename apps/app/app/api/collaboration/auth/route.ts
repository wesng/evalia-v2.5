import { auth, currentUser } from '@repo/auth/server';
import { authenticate } from '@repo/collaboration/auth';
import { NextRequest } from 'next/server';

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

export const POST = async (request: NextRequest) => {
  try {
    // Validate authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ 
          error: 'Authorization header is required for collaboration access' 
        }),
        { 
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Parse and validate request body
    let body: CollaborationAuthRequest;
    try {
      body = await request.json();
    } catch (parseError) {
      return new Response(
        JSON.stringify({ 
          error: 'Invalid JSON in request body' 
        }),
        { 
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Validate required parameters
    if (!body.room) {
      return new Response(
        JSON.stringify({ 
          error: 'Room parameter is required for collaboration' 
        }),
        { 
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    if (!body.userId) {
      return new Response(
        JSON.stringify({ 
          error: 'UserId parameter is required for collaboration' 
        }),
        { 
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Get authenticated user and organization context
  const user = await currentUser();
  const { orgId } = await auth();

  if (!user || !orgId) {
      return new Response(
        JSON.stringify({ 
          error: 'Authentication failed: invalid session' 
        }),
        { 
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      );
  }

    // Authenticate collaboration request with enterprise context
    // Note: Room access is controlled by org-level permissions in Liveblocks
    const authResult = await authenticate({
    userId: user.id,
    orgId,
    userInfo: {
        name: user.fullName ?? user.emailAddresses.at(0)?.emailAddress ?? 'Unknown User',
      avatar: user.imageUrl ?? undefined,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    },
  });

    return authResult;

  } catch (error) {
    console.error('[Collaboration Auth] Authentication error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal authentication service error' 
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
};
