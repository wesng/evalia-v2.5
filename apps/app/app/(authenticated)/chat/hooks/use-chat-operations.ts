import { useCallback, useMemo, useRef } from 'react';
import { ChatOperationsService } from '../services/ChatOperationsService';
import { useMessageStore } from './use-message-store';
import { useDocumentContext } from './use-document-context';
import {
  SendMessageOptions,
  UploadDocumentOptions,
  OperationResult,
  DocumentContext,
  ChatOperationsConfig,
} from '../types/message-store.types';

/**
 * Chat Operations Hook
 * 
 * Provides a unified interface for all chat and document operations.
 * This hook orchestrates the ChatOperationsService with the message
 * and document stores, replacing the complex multi-hook state management.
 */
export function useChatOperations(config?: Partial<ChatOperationsConfig>) {
  const messageStore = useMessageStore();
  const documentContext = useDocumentContext();
  
  // Create a stable service instance
  const serviceRef = useRef<ChatOperationsService | null>(null);
  
  if (!serviceRef.current) {
    serviceRef.current = new ChatOperationsService(config);
  }

  const service = serviceRef.current;

  // Memoize store interfaces to prevent unnecessary re-renders
  const messageStoreInterface = useMemo(() => ({
    addMessage: messageStore.addMessage,
    updateMessage: messageStore.updateMessage,
    setLoading: messageStore.setLoading,
    setError: messageStore.setError,
    clearError: messageStore.clearError,
    messages: messageStore.messages,
  }), [messageStore]);

  const documentStoreInterface = useMemo(() => ({
    setUploadState: documentContext.setUploadState,
    setDocument: documentContext.setDocument,
  }), [documentContext]);

  // Chat operations
  const sendMessage = useCallback(async (
    content: string,
    options?: Partial<SendMessageOptions>
  ): Promise<OperationResult> => {
    const sendOptions: SendMessageOptions = {
      content,
      documentContext: documentContext.currentDocument || undefined,
      retryOnFailure: true,
      ...options,
    };

    return service.sendMessage(sendOptions, messageStoreInterface);
  }, [service, documentContext.currentDocument, messageStoreInterface]);

  // Document operations
  const uploadDocument = useCallback(async (
    file: File,
    options?: Partial<UploadDocumentOptions>
  ): Promise<OperationResult<DocumentContext>> => {
    const uploadOptions: UploadDocumentOptions = {
      file,
      existingMessages: messageStore.messages,
      ...options,
    };

    return service.uploadDocument(
      uploadOptions,
      documentStoreInterface,
      messageStoreInterface
    );
  }, [service, messageStore.messages, documentStoreInterface, messageStoreInterface]);

  const uploadDocumentWithQuery = useCallback(async (
    file: File,
    query: string,
    options?: Partial<UploadDocumentOptions>
  ): Promise<OperationResult<DocumentContext>> => {
    const uploadOptions: UploadDocumentOptions = {
      file,
      withQuery: query,
      existingMessages: messageStore.messages,
      ...options,
    };

    return service.uploadDocument(
      uploadOptions,
      documentStoreInterface,
      messageStoreInterface
    );
  }, [service, messageStore.messages, documentStoreInterface, messageStoreInterface]);

  // Operation management
  const cancelOperation = useCallback(() => {
    service.cancel();
  }, [service]);

  // Enhanced utility operations (no useMemo to avoid Hook violations)
  const sendMessageSafe = useCallback(async (content: string): Promise<boolean> => {
    if (!content.trim()) {
      console.warn('[ChatOperations] Cannot send empty message');
      return false;
    }

    const result = await sendMessage(content);
    return result.success;
  }, [sendMessage]);

  const uploadDocumentSafe = useCallback(async (file: File): Promise<boolean> => {
    if (!file) {
      console.warn('[ChatOperations] No file provided for upload');
      return false;
    }

    if (file.type !== 'application/pdf') {
      console.warn('[ChatOperations] Only PDF files are supported');
      return false;
    }

    const result = await uploadDocument(file);
    return result.success;
  }, [uploadDocument]);

  const uploadAndQuery = useCallback(async (file: File, query: string): Promise<boolean> => {
    if (!file || !query.trim()) {
      console.warn('[ChatOperations] File and query are required');
      return false;
    }

    const result = await uploadDocumentWithQuery(file, query);
    return result.success;
  }, [uploadDocumentWithQuery]);

  const clearAllErrors = useCallback(() => {
    messageStore.clearError();
    documentContext.clearUploadError();
  }, [messageStore.clearError, documentContext.clearUploadError]);

  const resetAll = useCallback(() => {
    cancelOperation();
    messageStore.reset();
    documentContext.reset();
  }, [cancelOperation, messageStore.reset, documentContext.reset]);

  // Computed values (not memoized to avoid Hook violations)
  const isBusy = messageStore.isLoading || documentContext.isUploading;
  const hasMessages = messageStore.messages.length > 0;
  const hasDocument = documentContext.currentDocument !== null;

  const operationStatus = useMemo(() => {
    if (messageStore.isLoading) {
      return {
        type: 'chat' as const,
        status: 'loading' as const,
        message: 'Processing message...',
      };
    }

    if (documentContext.isUploading) {
      return {
        type: 'upload' as const,
        status: 'uploading' as const,
        message: 'Uploading document...',
        progress: documentContext.uploadProgress,
      };
    }

    if (messageStore.streamingState?.isStreaming) {
      return {
        type: 'streaming' as const,
        status: 'streaming' as const,
        message: 'Receiving response...',
      };
    }

    return {
      type: 'idle' as const,
      status: 'idle' as const,
      message: 'Ready',
    };
  }, [messageStore.isLoading, documentContext.isUploading, documentContext.uploadProgress, messageStore.streamingState?.isStreaming]);

  const currentError = useMemo(() => {
    return messageStore.error || 
           (documentContext.uploadError ? {
             type: 'upload' as const,
             message: documentContext.uploadError,
             retryable: true,
           } : null);
  }, [messageStore.error, documentContext.uploadError]);

  return {
    // Core operations
    sendMessage,
    uploadDocument,
    uploadDocumentWithQuery,
    cancelOperation,
    
    // Enhanced utilities
    sendMessageSafe,
    uploadDocumentSafe,
    uploadAndQuery,
    clearAllErrors,
    resetAll,
    
    // State access
    messageState: {
      messages: messageStore.messages,
      isLoading: messageStore.isLoading,
      error: messageStore.error,
      hasMessages,
    },
    
    documentState: {
      currentDocument: documentContext.currentDocument,
      isUploading: documentContext.isUploading,
      uploadError: documentContext.uploadError,
      uploadProgress: documentContext.uploadProgress,
      hasDocument,
    },
    
    // Combined state
    isBusy,
    operationStatus,
    currentError,
  };
}

/**
 * Hook for accessing only the chat operations (no state)
 */
export function useChatOperationsOnly(config?: Partial<ChatOperationsConfig>) {
  const operations = useChatOperations(config);
  
  return {
    sendMessage: operations.sendMessage,
    uploadDocument: operations.uploadDocument,
    uploadDocumentWithQuery: operations.uploadDocumentWithQuery,
    cancelOperation: operations.cancelOperation,
    sendMessageSafe: operations.sendMessageSafe,
    uploadDocumentSafe: operations.uploadDocumentSafe,
    uploadAndQuery: operations.uploadAndQuery,
    clearAllErrors: operations.clearAllErrors,
    resetAll: operations.resetAll,
  };
}

/**
 * Hook for accessing only the operation status
 */
export function useOperationStatus() {
  const operations = useChatOperations();
  
  return {
    isBusy: operations.isBusy,
    operationStatus: operations.operationStatus,
    currentError: operations.currentError,
    messageCount: operations.messageState.messages.length,
    hasDocument: operations.documentState.hasDocument,
    documentName: operations.documentState.currentDocument?.fileName,
  };
} 