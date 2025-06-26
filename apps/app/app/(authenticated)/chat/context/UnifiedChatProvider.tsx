'use client';

import {
  type Dispatch,
  createContext,
  useContext,
  useMemo,
  useReducer,
} from 'react';
import {
  type Action,
  type UnifiedChatState,
  chatReducer,
  initialState,
} from '../state/chat-store';

// 1. CREATE CONTEXT
interface UnifiedChatContextType {
  state: UnifiedChatState;
  dispatch: Dispatch<Action>;
}

const UnifiedChatContext = createContext<UnifiedChatContextType | undefined>(
  undefined
);

// 2. CREATE PROVIDER
interface UnifiedChatProviderProps {
  children: React.ReactNode;
}

export const UnifiedChatProvider = ({ children }: UnifiedChatProviderProps) => {
  const [state, dispatch] = useReducer(chatReducer, initialState);

  const contextValue = useMemo(
    () => ({
      state,
      dispatch,
    }),
    [state]
  );

  return (
    <UnifiedChatContext.Provider value={contextValue}>
      {children}
    </UnifiedChatContext.Provider>
  );
};

// 3. CREATE HOOKS for easy access
export const useUnifiedChatState = () => {
  const context = useContext(UnifiedChatContext);
  if (context === undefined) {
    throw new Error(
      'useUnifiedChatState must be used within a UnifiedChatProvider'
    );
  }
  return context.state;
};

export const useUnifiedChatDispatch = () => {
  const context = useContext(UnifiedChatContext);
  if (context === undefined) {
    throw new Error(
      'useUnifiedChatDispatch must be used within a UnifiedChatProvider'
    );
  }
  return context.dispatch;
};

// Optional: Combined hook
export const useUnifiedChat = () => {
  const context = useContext(UnifiedChatContext);
  if (context === undefined) {
    throw new Error('useUnifiedChat must be used within a UnifiedChatProvider');
  }
  return context;
};
