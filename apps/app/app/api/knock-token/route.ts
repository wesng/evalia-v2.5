import { auth } from '@clerk/nextjs/server';
import { signUserToken } from '@knocklabs/node/lib/tokenSigner';
import { NextResponse } from 'next/server';

import { env } from '../../../env';

export const GET = async () => {
  const { userId } = await auth();

  if (!userId) {
    return new Response('Unauthorized', { status: 401 });
  }

  if (!env.KNOCK_SIGNING_KEY) {
    console.error('Knock signing key is not configured.');
    return new Response('Internal server error', { status: 500 });
  }

  try {
    const token = await signUserToken(userId, {
      signingKey: env.KNOCK_SIGNING_KEY,
      expiresInSeconds: 3600, // 1 hour
    });

    return NextResponse.json({ token });
  } catch (error) {
    console.error('Failed to sign Knock user token:', error);
    return new Response('Internal server error', { status: 500 });
  }
}; 