import type { Message, ChatError, DocumentContext } from '../types/message-store.types';

// 1. STATE SHAPE
export interface UnifiedChatState {
  messages: Message[];
  operation: {
    type: 'idle' | 'sending' | 'uploading' | 'processing';
    progress?: number;
    message?: string;
  };
  error: ChatError | null;
  document: DocumentContext | null;
}

export const initialState: UnifiedChatState = {
  messages: [],
  operation: {
    type: 'idle',
    progress: 0,
    message: '',
  },
  error: null,
  document: null,
};

// 2. ACTIONS
export type Action =
  | { type: 'ADD_MESSAGE'; payload: Message }
  | { type: 'UPDATE_MESSAGE'; payload: { id: string; updates: Partial<Message> } }
  | { type: 'REMOVE_MESSAGE'; payload: string }
  | { type: 'CLEAR_MESSAGES' }
  | { type: 'SET_OPERATION'; payload: UnifiedChatState['operation'] }
  | { type: 'SET_ERROR'; payload: ChatError | null }
  | { type: 'SET_DOCUMENT'; payload: DocumentContext | null }
  | { type: 'RESET' };

// 3. REDUCER
export function chatReducer(state: UnifiedChatState, action: Action): UnifiedChatState {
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
          msg.id === action.payload.id ? { ...msg, ...action.payload.updates } : msg
        ),
      };
    case 'REMOVE_MESSAGE':
      return {
        ...state,
        messages: state.messages.filter((msg) => msg.id !== action.payload),
      };
    case 'CLEAR_MESSAGES':
      return { ...state, messages: [] };
    case 'SET_OPERATION':
      return { ...state, operation: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_DOCUMENT':
      return { ...state, document: action.payload };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
} 