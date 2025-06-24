import { useCallback, useMemo, useRef } from 'react';
import { ChatOperationsService } from '../services/ChatOperationsService';
import { useUnifiedChat } from '../context/UnifiedChatProvider';
import type {
  SendMessageOptions,
  UploadDocumentOptions,
  OperationResult,
  DocumentContext,
  ChatOperationsConfig,
  ChatError,
} from '../types/message-store.types';

export function useUnifiedChatOperations(config?: Partial<ChatOperationsConfig>) {
  const { state, dispatch } = useUnifiedChat();
  const serviceRef = useRef<ChatOperationsService | null>(null);

  if (!serviceRef.current) {
    serviceRef.current = new ChatOperationsService(config);
  }
  const service = serviceRef.current;

  const sendMessage = useCallback(
    async (
      content: string,
      options?: Partial<SendMessageOptions>,
    ): Promise<OperationResult> => {
      const sendOptions: SendMessageOptions = { content, ...options };
      return service.sendMessage(sendOptions, dispatch, state);
    },
    [service, dispatch, state],
  );

  const uploadDocument = useCallback(
    async (
      file: File,
      options?: Partial<UploadDocumentOptions>,
    ): Promise<OperationResult<DocumentContext>> => {
      const uploadOptions: UploadDocumentOptions = { file, ...options };
      return service.uploadDocument(uploadOptions, dispatch, state);
    },
    [service, dispatch, state],
  );

  const cancelOperation = useCallback(() => {
    service.cancel();
    dispatch({ type: 'SET_OPERATION', payload: { type: 'idle' } });
  }, [service, dispatch]);

  const clearAllErrors = useCallback(() => {
    dispatch({ type: 'SET_ERROR', payload: null });
  }, [dispatch]);

  const resetAll = useCallback(() => {
    service.cancel();
    dispatch({ type: 'RESET' });
  }, [service, dispatch]);

  // Derived state
  const isBusy = state.operation.type !== 'idle';
  const hasMessages = state.messages.length > 0;
  const hasDocument = state.document !== null;

  const operationStatus = useMemo(() => {
    return {
        type: state.operation.type,
        status: state.operation.type === 'idle' ? 'idle' : 'loading', // Simplified status
        message: state.operation.message || '',
        progress: state.operation.progress,
    };
  }, [state.operation]);

  const currentError: ChatError | null = useMemo(() => {
    return state.error;
  }, [state.error]);

  return {
    // Core operations
    sendMessage,
    uploadDocument,
    cancelOperation,
    clearAllErrors,
    resetAll,

    // State access
    messageState: {
      messages: state.messages,
      isLoading: isBusy,
      error: state.error,
      hasMessages,
    },
    documentState: {
      currentDocument: state.document,
      isUploading: state.operation.type === 'uploading',
      uploadError: state.error && state.error.type === 'upload' ? state.error.message : null,
      uploadProgress: state.operation.progress || 0,
      hasDocument,
    },

    // Combined state
    isBusy,
    operationStatus,
    currentError,
  };
} 