import { useCallback, useRef, useState } from 'react';

export interface PersistentInputState {
  value: string;
  isLocked: boolean;
  changeQueue: string[];
}

export const usePersistentInput = (initialValue = '') => {
  const [inputState, setInputState] = useState(initialValue);
  const [isLocked, setIsLocked] = useState(false);
  const changeQueueRef = useRef<string[]>([]);
  const lockCountRef = useRef(0);

  const handleChange = useCallback(
    (value: string) => {
      if (isLocked) {
        // Queue changes during locked operations
        changeQueueRef.current.push(value);
      } else {
        // Apply change immediately when unlocked
        setInputState(value);
      }
    },
    [isLocked]
  );

  const lock = useCallback((_reason?: string) => {
    lockCountRef.current++;
    setIsLocked(true);
  }, []);

  const unlock = useCallback((_reason?: string) => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1);

    if (lockCountRef.current === 0) {
      setIsLocked(false);

      // Apply the latest queued change if any
      if (changeQueueRef.current.length > 0) {
        const latestChange = changeQueueRef.current.at(-1);
        setInputState(latestChange);
        changeQueueRef.current = [];
      }
    } else {
    }
  }, []);

  const forceUpdate = useCallback((value: string, _reason?: string) => {
    // Force update regardless of lock state (for system updates)
    setInputState(value);
    changeQueueRef.current = []; // Clear queue since we're forcing a new value
  }, []);

  const clear = useCallback((_reason?: string) => {
    setInputState('');
    changeQueueRef.current = [];
  }, []);

  const getValue = useCallback(() => {
    // Return the most current value (queued or actual)
    if (changeQueueRef.current.length > 0) {
      return changeQueueRef.current.at(-1);
    }
    return inputState;
  }, [inputState]);

  const isEmpty = useCallback(() => {
    const currentValue = getValue();
    return !currentValue || !currentValue.trim();
  }, [getValue]);

  const hasContent = useCallback(() => {
    return !isEmpty();
  }, [isEmpty]);

  return {
    value: inputState,
    isLocked,
    handleChange,
    lock,
    unlock,
    forceUpdate,
    clear,
    getValue,
    hasQueuedChanges: changeQueueRef.current.length > 0,
    isEmpty,
    hasContent,
  };
};
