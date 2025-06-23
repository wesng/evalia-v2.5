import { useCallback, useMemo } from 'react';
import { useMessageStoreContext } from '../context/MessageStoreContext';
import { 
  Message, 
  MessageStore, 
  StateValidationResult,
  MessageWithTimestamp 
} from '../types/message-store.types';

/**
 * Message Store Hook
 * 
 * Provides convenient access to the unified message store with additional
 * utility functions for common operations. This hook replaces the complex
 * useCustomChat + useDocumentProcessor pattern.
 */
export function useMessageStore() {
  const store = useMessageStoreContext();

  // Utility functions for common message operations
  const utilities = useMemo(() => ({
    /**
     * Gets the last message from the store
     */
    getLastMessage: (): Message | null => {
      const messages = store.messages;
      return messages.length > 0 ? messages[messages.length - 1] : null;
    },

    /**
     * Gets messages by role
     */
    getMessagesByRole: (role: Message['role']): Message[] => {
      return store.messages.filter(message => message.role === role);
    },

    /**
     * Gets the count of messages by role
     */
    getMessageCountByRole: (role: Message['role']): number => {
      return store.messages.filter(message => message.role === role).length;
    },

    /**
     * Checks if there are any messages
     */
    hasMessages: (): boolean => {
      return store.messages.length > 0;
    },

    /**
     * Checks if the last message is from the assistant
     */
    lastMessageIsAssistant: (): boolean => {
      const lastMessage = utilities.getLastMessage();
      return lastMessage?.role === 'assistant';
    },

    /**
     * Checks if the system is busy (loading, uploading, or streaming)
     */
    isBusy: (): boolean => {
      return store.isLoading || 
             store.uploadState.isUploading || 
             store.streamingState.isStreaming;
    },

    /**
     * Gets a message by ID
     */
    getMessageById: (id: string): Message | null => {
      return store.messages.find(message => message.id === id) || null;
    },

    /**
     * Validates the current state for consistency
     */
    validateState: (): StateValidationResult => {
      const errors: string[] = [];
      const warnings: string[] = [];

      // Check for duplicate message IDs
      const messageIds = store.messages.map(m => m.id);
      const uniqueIds = new Set(messageIds);
      if (messageIds.length !== uniqueIds.size) {
        errors.push('Duplicate message IDs detected');
      }

      // Check message ordering
      for (let i = 1; i < store.messages.length; i++) {
        const prevId = parseInt(store.messages[i - 1].id) || 0;
        const currentId = parseInt(store.messages[i].id) || 0;
        if (currentId < prevId) {
          warnings.push('Messages may not be in chronological order');
          break;
        }
      }

      // Check for empty messages
      const emptyMessages = store.messages.filter(m => !m.content.trim());
      if (emptyMessages.length > 0) {
        warnings.push(`${emptyMessages.length} messages have empty content`);
      }

      return {
        valid: errors.length === 0,
        errors,
        warnings,
      };
    },

    /**
     * Creates a new message with timestamp
     */
    createMessage: (
      role: Message['role'], 
      content: string, 
      id?: string
    ): Message => {
      return {
        id: id || Date.now().toString(),
        role,
        content,
        parts: [{ type: 'text', text: content }],
      };
    },

    /**
     * Creates a message with timestamp for tracking
     */
    createMessageWithTimestamp: (
      role: Message['role'], 
      content: string, 
      id?: string
    ): MessageWithTimestamp => {
      return {
        ...utilities.createMessage(role, content, id),
        timestamp: Date.now(),
      };
    },
  }), [store.messages, store.isLoading, store.uploadState, store.streamingState]);

  // Enhanced operations with validation - FIXED: No useCallback inside useMemo
  const addMessageSafe = useCallback((message: Message) => {
    if (!message.content.trim()) {
      console.warn('[MessageStore] Attempted to add message with empty content');
      return;
    }
    
    if (!message.id) {
      console.warn('[MessageStore] Attempted to add message without ID');
      return;
    }

    store.addMessage(message);
  }, [store]);

  const addMessagesSafe = useCallback((messages: Message[]) => {
    const validMessages = messages.filter(m => m.content.trim() && m.id);
    
    if (validMessages.length !== messages.length) {
      console.warn(`[MessageStore] Filtered out ${messages.length - validMessages.length} invalid messages`);
    }

    if (validMessages.length > 0) {
      store.addMessages(validMessages);
    }
  }, [store]);

  const updateMessageSafe = useCallback((id: string, updates: Partial<Message>) => {
    const existingMessage = utilities.getMessageById(id);
    
    if (!existingMessage) {
      console.warn(`[MessageStore] Attempted to update non-existent message: ${id}`);
      return;
    }

    // Prevent clearing content accidentally
    if (updates.content !== undefined && !updates.content.trim()) {
      console.warn('[MessageStore] Attempted to update message with empty content');
      return;
    }

    store.updateMessage(id, updates);
  }, [store, utilities]);

  const clearMessagesConfirmed = useCallback(() => {
    if (store.messages.length === 0) {
      return;
    }

    console.log(`[MessageStore] Clearing ${store.messages.length} messages`);
    store.clearMessages();
  }, [store]);

  const resetConfirmed = useCallback(() => {
    console.log('[MessageStore] Resetting entire message store');
    store.reset();
  }, [store]);

  // Return the complete store interface with utilities
  return {
    // Direct store access
    ...store,
    
    // Utility functions
    ...utilities,
    
    // Enhanced operations - FIXED: Individual hooks instead of object
    addMessageSafe,
    addMessagesSafe,
    updateMessageSafe,
    clearMessagesConfirmed,
    resetConfirmed,
    
    // State validation
    isStateValid: utilities.validateState().valid,
    stateValidation: utilities.validateState(),
  };
}

/**
 * Hook for accessing only the message store state (read-only)
 */
export function useMessageStoreState() {
  const store = useMessageStore();
  
  return {
    messages: store.messages,
    isLoading: store.isLoading,
    error: store.error,
    uploadState: store.uploadState,
    streamingState: store.streamingState,
    lastMessageTimestamp: store.lastMessageTimestamp,
    hasMessages: store.hasMessages(),
    isBusy: store.isBusy(),
    isStateValid: store.isStateValid,
  };
}

/**
 * Hook for accessing only the message store actions
 */
export function useMessageStoreActions() {
  const store = useMessageStore();
  
  return {
    addMessage: store.addMessageSafe,
    addMessages: store.addMessagesSafe,
    updateMessage: store.updateMessageSafe,
    removeMessage: store.removeMessage,
    clearMessages: store.clearMessagesConfirmed,
    setLoading: store.setLoading,
    setError: store.setError,
    clearError: store.clearError,
    setUploadState: store.setUploadState,
    clearUploadState: store.clearUploadState,
    setStreamingState: store.setStreamingState,
    clearStreamingState: store.clearStreamingState,
    reset: store.resetConfirmed,
    createMessage: store.createMessage,
  };
} 