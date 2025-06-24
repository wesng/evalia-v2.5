'use client';

import {
  KnockFeedProvider,
  KnockProvider,
} from '@knocklabs/react';
import { useAuth } from '@clerk/nextjs';
import { createContext, useContext, useEffect, useState } from 'react';
import { keys } from '../keys';

const {
  NEXT_PUBLIC_KNOCK_API_KEY: knockApiKey,
  NEXT_PUBLIC_KNOCK_FEED_CHANNEL_ID: knockFeedChannelId = 'dev-inbox',
} = keys();

const KnockFeedReadyContext = createContext(false);
export const useIsKnockFeedReady = () => useContext(KnockFeedReadyContext);

interface NotificationsProviderProps {
  children: React.ReactNode;
}

export const NotificationsProvider = ({
  children,
}: NotificationsProviderProps) => {
  const { userId, isLoaded } = useAuth();
  const [userToken, setUserToken] = useState<string | undefined>();

  const fetchToken = async () => {
    try {
      const response = await fetch('/api/knock-token');
      if (!response.ok) {
        throw new Error('Failed to fetch Knock token');
      }
      const data = await response.json();
      return data.token;
    } catch (error) {
      console.error('Error fetching Knock user token:', error);
      // Set token to undefined on error to unblock rendering
      setUserToken(undefined);
      return undefined;
    }
  };

  useEffect(() => {
    if (!isLoaded) return;

    if (!userId) {
      setUserToken(undefined);
      return;
    }

    const initToken = async () => {
      const token = await fetchToken();
      setUserToken(token);
    }

    initToken();
  }, [isLoaded, userId]);

  const isFeedReady =
    isLoaded && !!userId && !!userToken && !!knockFeedChannelId;

  return (
    <KnockProvider
      apiKey={knockApiKey}
      userId={userId}
      userToken={userToken}
      onUserTokenExpiring={async () => {
        const newToken = await fetchToken();
        return newToken;
      }}
    >
      <KnockFeedReadyContext.Provider value={isFeedReady}>
        {isFeedReady ? (
          <KnockFeedProvider feedId={knockFeedChannelId}>
            {children}
          </KnockFeedProvider>
        ) : (
          children
        )}
      </KnockFeedReadyContext.Provider>
    </KnockProvider>
  );
};
