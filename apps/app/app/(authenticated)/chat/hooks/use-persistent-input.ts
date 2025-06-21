import { useState, useCallback, useRef } from 'react';

export interface PersistentInputState {
  value: string;
  isLocked: boolean;
  changeQueue: string[];
}

export const usePersistentInput = (initialValue: string = '') => {
  const [inputState, setInputState] = useState(initialValue);
  const [isLocked, setIsLocked] = useState(false);
  const changeQueueRef = useRef<string[]>([]);
  const lockCountRef = useRef(0);

  const handleChange = useCallback((value: string) => {
    if (isLocked) {
      // Queue changes during locked operations
      changeQueueRef.current.push(value);
      console.log('[PersistentInput] Queued change during lock:', value.slice(0, 50) + '...');
    } else {
      // Apply change immediately when unlocked
      setInputState(value);
    }
  }, [isLocked]);

  const lock = useCallback((reason?: string) => {
    lockCountRef.current++;
    setIsLocked(true);
    console.log(`[PersistentInput] Locked (count: ${lockCountRef.current})${reason ? ` - ${reason}` : ''}`);
  }, []);

  const unlock = useCallback((reason?: string) => {
    lockCountRef.current = Math.max(0, lockCountRef.current - 1);
    
    if (lockCountRef.current === 0) {
      setIsLocked(false);
      
      // Apply the latest queued change if any
      if (changeQueueRef.current.length > 0) {
        const latestChange = changeQueueRef.current[changeQueueRef.current.length - 1];
        setInputState(latestChange);
        console.log(`[PersistentInput] Applied queued change: ${latestChange.slice(0, 50)}...`);
        changeQueueRef.current = [];
      }
      
      console.log(`[PersistentInput] Unlocked${reason ? ` - ${reason}` : ''}`);
    } else {
      console.log(`[PersistentInput] Still locked (count: ${lockCountRef.current})${reason ? ` - ${reason}` : ''}`);
    }
  }, []);

  const forceUpdate = useCallback((value: string, reason?: string) => {
    // Force update regardless of lock state (for system updates)
    setInputState(value);
    changeQueueRef.current = []; // Clear queue since we're forcing a new value
    console.log(`[PersistentInput] Force update: ${value.slice(0, 50)}...${reason ? ` - ${reason}` : ''}`);
  }, []);

  const clear = useCallback((reason?: string) => {
    setInputState('');
    changeQueueRef.current = [];
    console.log(`[PersistentInput] Cleared${reason ? ` - ${reason}` : ''}`);
  }, []);

  const getValue = useCallback(() => {
    // Return the most current value (queued or actual)
    if (changeQueueRef.current.length > 0) {
      return changeQueueRef.current[changeQueueRef.current.length - 1];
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
    hasContent
  };
}; 