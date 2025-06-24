'use client';

import {
  NotificationFeedPopover,
  NotificationIconButton,
} from '@knocklabs/react';
import type { RefObject } from 'react';
import { useRef, useState } from 'react';
import { keys } from '../keys';
import { useIsKnockFeedReady } from './provider';

// Required CSS import, unless you're overriding the styling
import '@knocklabs/react/dist/index.css';
import '../styles.css';

export const NotificationsTrigger = () => {
  const [isVisible, setIsVisible] = useState(false);
  const notifButtonRef = useRef<HTMLButtonElement>(null);
  const isFeedReady = useIsKnockFeedReady();

  const handleClose = (event: Event) => {
    if (
      notifButtonRef.current &&
      !notifButtonRef.current.contains(event.target as Node)
    ) {
      setIsVisible(false);
    }
  };

  if (!keys().NEXT_PUBLIC_KNOCK_API_KEY || !isFeedReady) {
    return null;
  }

  return (
    <>
      <NotificationIconButton
        onClick={() => setIsVisible(!isVisible)}
        ref={notifButtonRef}
      />
      {notifButtonRef.current && (
        <NotificationFeedPopover
          buttonRef={notifButtonRef as RefObject<HTMLElement>}
          isVisible={isVisible}
          onClose={handleClose}
        />
      )}
    </>
  );
};
