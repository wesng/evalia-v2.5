import { useCallback, useMemo } from 'react';
import { useUnifiedChat } from '../context/UnifiedChatProvider';
import { ChatOperationsService } from '../services/ChatOperationsService';
import type {
  SendMessageOptions,
  UploadDocumentOptions,
} from '../types/message-store.types';

const service = new ChatOperationsService();

/**
 * Custom hook to manage all chat interactions and state.
 * This is the central point of control for the chat UI.
 */
export function useUnifiedChatOperations() {
  const { state, dispatch } = useUnifiedChat();

  const sendMessage = useCallback(
    (
      content: string,
      options?: Partial<Omit<SendMessageOptions, 'content'>>
    ) => {
      return service.sendMessage({ content, ...options }, dispatch, state);
    },
    [state]
  );

  const uploadDocument = useCallback(
    (file: File, options?: Partial<Omit<UploadDocumentOptions, 'file'>>) => {
      return service.uploadDocument({ file, ...options }, dispatch);
    },
    [dispatch]
  );

  const removeDocument = useCallback(() => {
    return service.removeDocument(dispatch);
  }, [dispatch]);

  const cancelOperation = useCallback(() => {
    service.cancel();
  }, []);

  const clearAllErrors = useCallback(() => {
    dispatch({ type: 'SET_ERROR', payload: null });
  }, [dispatch]);

  const resetAll = useCallback(() => {
    service.cancel();
    dispatch({ type: 'RESET' });
  }, [dispatch]);

  return useMemo(
    () => ({
      // --- Actions ---
      sendMessage,
      uploadDocument,
      removeDocument,
      cancelOperation,
      clearAllErrors,
      resetAll,

      // --- State Access ---
      unifiedState: state,
      messageState: {
        messages: state.messages,
      },

      // --- Derived State for Convenience ---
      isBusy:
        state.fileStatus.type !== 'idle' ||
        state.chatStatus.type === 'sending' ||
        state.chatStatus.type === 'streaming',
    }),
    [
      state,
      sendMessage,
      uploadDocument,
      removeDocument,
      cancelOperation,
      clearAllErrors,
      resetAll,
    ]
  );
}
