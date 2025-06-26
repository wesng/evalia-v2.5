import type {
  ChatError,
  Message,
  UnifiedChatState,
} from '../types/message-store.types';

// Re-export core types for consumers of this module
export type { Message, ChatError, UnifiedChatState };

/**
 * Action types for the chat store reducer
 */
export type Action =
  | { type: 'ADD_MESSAGE'; payload: Message }
  | {
      type: 'UPDATE_MESSAGE';
      payload: { id: string; updates: Partial<Message> };
    }
  | { type: 'SET_MESSAGES'; payload: Message[] }
  | { type: 'SET_DOCUMENT'; payload: UnifiedChatState['document'] }
  | {
      type: 'SET_FILE_STATUS';
      payload: Partial<UnifiedChatState['fileStatus']>;
    }
  | {
      type: 'SET_CHAT_STATUS';
      payload: Partial<UnifiedChatState['chatStatus']>;
    }
  | { type: 'SET_ERROR'; payload: ChatError | null }
  | { type: 'RESET' };

/**
 * Initial state for the unified chat store
 */
export const initialState: UnifiedChatState = {
  messages: [],
  document: null,
  fileStatus: {
    type: 'idle',
    progress: 0,
    message: null,
  },
  chatStatus: {
    type: 'awaiting_input',
    message: null,
  },
  error: null,
};

/**
 * Reducer function for the unified chat store
 */
export const chatReducer = (
  state: UnifiedChatState,
  action: Action
): UnifiedChatState => {
  switch (action.type) {
    case 'ADD_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.payload],
      };

    case 'UPDATE_MESSAGE':
      return {
        ...state,
        messages: state.messages.map((msg) =>
          msg.id === action.payload.id
            ? { ...msg, ...action.payload.updates }
            : msg
        ),
      };

    case 'SET_MESSAGES':
      return {
        ...state,
        messages: action.payload,
      };

    case 'SET_DOCUMENT':
      return {
        ...state,
        document: action.payload,
      };

    case 'SET_FILE_STATUS':
      return {
        ...state,
        fileStatus: { ...state.fileStatus, ...action.payload },
      };

    case 'SET_CHAT_STATUS':
      return {
        ...state,
        chatStatus: { ...state.chatStatus, ...action.payload },
      };

    case 'SET_ERROR':
      return {
        ...state,
        error: action.payload,
      };

    case 'RESET':
      return initialState;

    default:
      return state;
  }
};
