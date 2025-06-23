'use client';

import React, { createContext, useReducer, useCallback, useMemo, ReactNode } from 'react';
import {
  MessageStore,
  MessageStoreState,
  MessageStoreActions,
  Message,
  ChatError,
  UploadState,
  StreamingState,
} from '../types/message-store.types';

/**
 * Message Store Action Types
 */
enum MessageStoreActionType {
  ADD_MESSAGE = 'ADD_MESSAGE',
  ADD_MESSAGES = 'ADD_MESSAGES',
  UPDATE_MESSAGE = 'UPDATE_MESSAGE',
  REMOVE_MESSAGE = 'REMOVE_MESSAGE',
  CLEAR_MESSAGES = 'CLEAR_MESSAGES',
  SET_LOADING = 'SET_LOADING',
  SET_ERROR = 'SET_ERROR',
  CLEAR_ERROR = 'CLEAR_ERROR',
  SET_UPLOAD_STATE = 'SET_UPLOAD_STATE',
  CLEAR_UPLOAD_STATE = 'CLEAR_UPLOAD_STATE',
  SET_STREAMING_STATE = 'SET_STREAMING_STATE',
  CLEAR_STREAMING_STATE = 'CLEAR_STREAMING_STATE',
  RESET = 'RESET',
}

/**
 * Message Store Action Interfaces
 */
interface BaseAction {
  type: MessageStoreActionType;
}

interface AddMessageAction extends BaseAction {
  type: MessageStoreActionType.ADD_MESSAGE;
  payload: Message;
}

interface AddMessagesAction extends BaseAction {
  type: MessageStoreActionType.ADD_MESSAGES;
  payload: Message[];
}

interface UpdateMessageAction extends BaseAction {
  type: MessageStoreActionType.UPDATE_MESSAGE;
  payload: { id: string; updates: Partial<Message> };
}

interface RemoveMessageAction extends BaseAction {
  type: MessageStoreActionType.REMOVE_MESSAGE;
  payload: string;
}

interface SetLoadingAction extends BaseAction {
  type: MessageStoreActionType.SET_LOADING;
  payload: boolean;
}

interface SetErrorAction extends BaseAction {
  type: MessageStoreActionType.SET_ERROR;
  payload: ChatError | null;
}

interface SetUploadStateAction extends BaseAction {
  type: MessageStoreActionType.SET_UPLOAD_STATE;
  payload: Partial<UploadState>;
}

interface SetStreamingStateAction extends BaseAction {
  type: MessageStoreActionType.SET_STREAMING_STATE;
  payload: Partial<StreamingState>;
}

interface SimpleAction extends BaseAction {
  type: 
    | MessageStoreActionType.CLEAR_MESSAGES
    | MessageStoreActionType.CLEAR_ERROR
    | MessageStoreActionType.CLEAR_UPLOAD_STATE
    | MessageStoreActionType.CLEAR_STREAMING_STATE
    | MessageStoreActionType.RESET;
}

type MessageStoreAction =
  | AddMessageAction
  | AddMessagesAction
  | UpdateMessageAction
  | RemoveMessageAction
  | SetLoadingAction
  | SetErrorAction
  | SetUploadStateAction
  | SetStreamingStateAction
  | SimpleAction;

/**
 * Initial state for the message store
 */
const INITIAL_STATE: MessageStoreState = {
  messages: [],
  isLoading: false,
  error: null,
  uploadState: {
    isUploading: false,
    uploadProgress: 0,
    uploadError: null,
  },
  streamingState: {
    isStreaming: false,
    currentMessageId: undefined,
    streamingContent: '',
  },
  lastMessageTimestamp: null,
};

/**
 * Message store reducer - handles all state transitions
 */
function messageStoreReducer(
  state: MessageStoreState,
  action: MessageStoreAction
): MessageStoreState {
  switch (action.type) {
    case MessageStoreActionType.ADD_MESSAGE: {
      const newMessage = action.payload;
      
      // Prevent duplicate messages
      const existingIndex = state.messages.findIndex(m => m.id === newMessage.id);
      if (existingIndex !== -1) {
        console.warn(`[MessageStore] Preventing duplicate message with ID: ${newMessage.id}`);
        return state;
      }

      // Add message and maintain chronological order
      const newMessages = [...state.messages, newMessage];
      newMessages.sort((a, b) => {
        const timeA = parseInt(a.id) || 0;
        const timeB = parseInt(b.id) || 0;
        return timeA - timeB;
      });

      return {
        ...state,
        messages: newMessages,
        lastMessageTimestamp: Date.now(),
      };
    }

    case MessageStoreActionType.ADD_MESSAGES: {
      const newMessages = action.payload;
      
      // Filter out duplicates
      const existingIds = new Set(state.messages.map(m => m.id));
      const uniqueNewMessages = newMessages.filter(m => !existingIds.has(m.id));
      
      if (uniqueNewMessages.length === 0) {
        return state;
      }

      // Merge and sort all messages
      const allMessages = [...state.messages, ...uniqueNewMessages];
      allMessages.sort((a, b) => {
        const timeA = parseInt(a.id) || 0;
        const timeB = parseInt(b.id) || 0;
        return timeA - timeB;
      });

      return {
        ...state,
        messages: allMessages,
        lastMessageTimestamp: Date.now(),
      };
    }

    case MessageStoreActionType.UPDATE_MESSAGE: {
      const { id, updates } = action.payload;
      
      const updatedMessages = state.messages.map(message =>
        message.id === id ? { ...message, ...updates } : message
      );

      return {
        ...state,
        messages: updatedMessages,
        lastMessageTimestamp: Date.now(),
      };
    }

    case MessageStoreActionType.REMOVE_MESSAGE: {
      const messageId = action.payload;
      
      return {
        ...state,
        messages: state.messages.filter(message => message.id !== messageId),
        lastMessageTimestamp: Date.now(),
      };
    }

    case MessageStoreActionType.CLEAR_MESSAGES: {
      return {
        ...state,
        messages: [],
        lastMessageTimestamp: null,
      };
    }

    case MessageStoreActionType.SET_LOADING: {
      return {
        ...state,
        isLoading: action.payload,
      };
    }

    case MessageStoreActionType.SET_ERROR: {
      return {
        ...state,
        error: action.payload,
      };
    }

    case MessageStoreActionType.CLEAR_ERROR: {
      return {
        ...state,
        error: null,
      };
    }

    case MessageStoreActionType.SET_UPLOAD_STATE: {
      return {
        ...state,
        uploadState: {
          ...state.uploadState,
          ...action.payload,
        },
      };
    }

    case MessageStoreActionType.CLEAR_UPLOAD_STATE: {
      return {
        ...state,
        uploadState: INITIAL_STATE.uploadState,
      };
    }

    case MessageStoreActionType.SET_STREAMING_STATE: {
      return {
        ...state,
        streamingState: {
          ...state.streamingState,
          ...action.payload,
        },
      };
    }

    case MessageStoreActionType.CLEAR_STREAMING_STATE: {
      return {
        ...state,
        streamingState: INITIAL_STATE.streamingState,
      };
    }

    case MessageStoreActionType.RESET: {
      return INITIAL_STATE;
    }

    default:
      return state;
  }
}

/**
 * Message Store Context
 */
const MessageStoreContext = createContext<MessageStore | null>(null);

/**
 * Message Store Provider Props
 */
interface MessageStoreProviderProps {
  children: ReactNode;
}

/**
 * Message Store Provider Component
 * 
 * Provides unified message state management throughout the chat application.
 * Replaces the complex 3-source state synchronization with a single source of truth.
 */
export function MessageStoreProvider({ children }: MessageStoreProviderProps) {
  const [state, dispatch] = useReducer(messageStoreReducer, INITIAL_STATE);

  // Message operations
  const addMessage = useCallback((message: Message) => {
    dispatch({ type: MessageStoreActionType.ADD_MESSAGE, payload: message });
  }, []);

  const addMessages = useCallback((messages: Message[]) => {
    dispatch({ type: MessageStoreActionType.ADD_MESSAGES, payload: messages });
  }, []);

  const updateMessage = useCallback((id: string, updates: Partial<Message>) => {
    dispatch({ 
      type: MessageStoreActionType.UPDATE_MESSAGE, 
      payload: { id, updates } 
    });
  }, []);

  const removeMessage = useCallback((id: string) => {
    dispatch({ type: MessageStoreActionType.REMOVE_MESSAGE, payload: id });
  }, []);

  const clearMessages = useCallback(() => {
    dispatch({ type: MessageStoreActionType.CLEAR_MESSAGES });
  }, []);

  // Loading state operations
  const setLoading = useCallback((loading: boolean) => {
    dispatch({ type: MessageStoreActionType.SET_LOADING, payload: loading });
  }, []);

  // Error operations
  const setError = useCallback((error: ChatError | null) => {
    dispatch({ type: MessageStoreActionType.SET_ERROR, payload: error });
  }, []);

  const clearError = useCallback(() => {
    dispatch({ type: MessageStoreActionType.CLEAR_ERROR });
  }, []);

  // Upload state operations
  const setUploadState = useCallback((uploadState: Partial<UploadState>) => {
    dispatch({ 
      type: MessageStoreActionType.SET_UPLOAD_STATE, 
      payload: uploadState 
    });
  }, []);

  const clearUploadState = useCallback(() => {
    dispatch({ type: MessageStoreActionType.CLEAR_UPLOAD_STATE });
  }, []);

  // Streaming operations
  const setStreamingState = useCallback((streamingState: Partial<StreamingState>) => {
    dispatch({ 
      type: MessageStoreActionType.SET_STREAMING_STATE, 
      payload: streamingState 
    });
  }, []);

  const clearStreamingState = useCallback(() => {
    dispatch({ type: MessageStoreActionType.CLEAR_STREAMING_STATE });
  }, []);

  // Utility operations
  const reset = useCallback(() => {
    dispatch({ type: MessageStoreActionType.RESET });
  }, []);

  // Memoize the store value to prevent unnecessary re-renders
  const store = useMemo<MessageStore>(() => ({
    // State
    messages: state.messages,
    isLoading: state.isLoading,
    error: state.error,
    uploadState: state.uploadState,
    streamingState: state.streamingState,
    lastMessageTimestamp: state.lastMessageTimestamp,
    
    // Actions
    addMessage,
    addMessages,
    updateMessage,
    removeMessage,
    clearMessages,
    setLoading,
    setError,
    clearError,
    setUploadState,
    clearUploadState,
    setStreamingState,
    clearStreamingState,
    reset,
  }), [
    state,
    addMessage,
    addMessages,
    updateMessage,
    removeMessage,
    clearMessages,
    setLoading,
    setError,
    clearError,
    setUploadState,
    clearUploadState,
    setStreamingState,
    clearStreamingState,
    reset,
  ]);

  return (
    <MessageStoreContext.Provider value={store}>
      {children}
    </MessageStoreContext.Provider>
  );
}

/**
 * Hook to access the message store
 * 
 * @throws Error if used outside of MessageStoreProvider
 */
export function useMessageStoreContext(): MessageStore {
  const context = React.useContext(MessageStoreContext);
  
  if (!context) {
    throw new Error('useMessageStoreContext must be used within a MessageStoreProvider');
  }
  
  return context;
}

export { MessageStoreContext }; 