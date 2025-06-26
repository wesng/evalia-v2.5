import { upload } from '@vercel/blob/client';
import type { Dispatch } from 'react';
import type { Action } from '../state/chat-store';
import type {
  ChatError,
  ChatOperationsConfig,
  DocumentContext,
  Message,
  OperationResult,
  SendMessageOptions,
  UnifiedChatState,
  UploadDocumentOptions,
} from '../types/message-store.types';

/**
 * Default configuration for chat operations
 */
const DEFAULT_CONFIG: ChatOperationsConfig = {
  apiEndpoint: '/api/chat',
  documentApiEndpoint: '/api/documents/upload/upload-token',
  maxRetries: 3,
  retryDelay: 1000, // milliseconds
};

/**
 * Allowed MIME types for document uploads.
 * Currently supports PDF and Microsoft Word documents (DOC / DOCX).
 */
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
] as const;

const isSupportedMimeType = (mimeType: string): boolean =>
  (ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType);

/**
 * Chat Operations Service
 * Centralizes all chat and document operations.
 */
export class ChatOperationsService {
  private config: ChatOperationsConfig;
  private abortController: AbortController | null = null;
  private pollingIntervalId: NodeJS.Timeout | null = null;

  constructor(config?: Partial<ChatOperationsConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Sends a chat message and handles streaming response
   */
  async sendMessage(
    options: SendMessageOptions,
    dispatch: Dispatch<Action>,
    state: UnifiedChatState
  ): Promise<OperationResult> {
    const { content, retryOnFailure = true } = options;
    const documentContext = state.document;

    if (!content.trim()) {
      const error: ChatError = {
        type: 'validation',
        message: 'Message content cannot be empty',
        retryable: false,
      };
      dispatch({ type: 'SET_ERROR', payload: error });
      return { success: false, error };
    }

    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({
      type: 'SET_CHAT_STATUS',
      payload: { type: 'sending', message: 'Sending...' },
    });

    try {
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: content.trim(),
      };
      dispatch({ type: 'ADD_MESSAGE', payload: userMessage });

      const requestBody = {
        messages: [...state.messages, userMessage],
        ...(documentContext && { documentContext }),
      };

      this.abortController = new AbortController();
      const response = await fetch(this.config.apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({
            error: { message: `Request failed with status ${response.status}` },
          }));
        throw new Error(
          errorData.error?.message ||
            `Request failed with status ${response.status}`
        );
      }

      dispatch({ type: 'SET_CHAT_STATUS', payload: { type: 'streaming' } });
      await this.handleStreamingResponse(response, dispatch);

      return { success: true };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        dispatch({
          type: 'SET_CHAT_STATUS',
          payload: { type: 'awaiting_input' },
        });
        return {
          success: false,
          error: { type: 'cancelled', message: 'Request cancelled' },
        };
      }

      const chatError: ChatError = {
        type: this.categorizeError(error),
        message:
          error instanceof Error ? error.message : 'Unknown error occurred',
        retryable: this.isRetryableError(error),
      };

      dispatch({ type: 'SET_ERROR', payload: chatError });
      dispatch({
        type: 'SET_CHAT_STATUS',
        payload: { type: 'awaiting_input' },
      });

      if (retryOnFailure && chatError.retryable) {
        await this.delay(this.config.retryDelay);
        return this.sendMessage(
          { ...options, retryOnFailure: false },
          dispatch,
          state
        );
      }

      return { success: false, error: chatError };
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Uploads a document and starts polling for processing status.
   */
  async uploadDocument(
    options: UploadDocumentOptions,
    dispatch: Dispatch<Action>
  ): Promise<OperationResult<DocumentContext>> {
    const { file, onProgress } = options;

    if (!file || !isSupportedMimeType(file.type)) {
      const error: ChatError = {
        type: 'validation',
        message: 'Only PDF or Word documents (DOC/DOCX) are supported',
        retryable: false,
      };
      dispatch({ type: 'SET_ERROR', payload: error });
      return { success: false, error };
    }

    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({
      type: 'SET_FILE_STATUS',
      payload: {
        type: 'uploading',
        progress: 0,
        message: `Uploading ${file.name}...`,
      },
    });

    try {
      const newBlob = await upload(file.name, file, {
        access: 'public',
        handleUploadUrl: this.config.documentApiEndpoint,
        onUploadProgress: (event) => {
          const progress =
            event.total > 0
              ? Math.round((event.loaded / event.total) * 100)
              : 0;
          dispatch({ type: 'SET_FILE_STATUS', payload: { progress } });
          onProgress?.(progress);
        },
      });

      dispatch({
        type: 'SET_FILE_STATUS',
        payload: { type: 'processing', message: 'Processing document...' },
      });

      const processResponse = await fetch('/api/documents/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: newBlob.url, pathname: newBlob.pathname }),
      });

      if (!processResponse.ok) {
        throw new Error('Failed to start document processing.');
      }

      const { documentId } = await processResponse.json();

      const documentContext: DocumentContext = {
        fileName: file.name,
        documentId: documentId,
        documentUrl: newBlob.url,
        pages: 0,
        characters: 0,
      };

      dispatch({ type: 'SET_DOCUMENT', payload: documentContext });

      this.startPollingForCompletion(documentId, dispatch);

      return { success: true, data: documentContext };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Upload failed';
      const chatError: ChatError = {
        type: 'upload',
        message: errorMessage,
        retryable: false,
      };
      dispatch({ type: 'SET_ERROR', payload: chatError });
      dispatch({
        type: 'SET_FILE_STATUS',
        payload: { type: 'error', message: errorMessage },
      });
      return { success: false, error: chatError };
    }
  }

  /**
   * Removes the current document.
   */
  removeDocument(dispatch: Dispatch<Action>): OperationResult {
    this.stopPolling();
    dispatch({ type: 'SET_DOCUMENT', payload: null });
    dispatch({
      type: 'SET_FILE_STATUS',
      payload: { type: 'idle', progress: 0, message: null },
    });
    dispatch({ type: 'SET_ERROR', payload: null });
    return { success: true };
  }

  /**
   * Cancels any ongoing operation.
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.stopPolling();
  }

  /**
   * Polls the status endpoint to check for document processing completion.
   */
  private startPollingForCompletion(
    documentId: string,
    dispatch: Dispatch<Action>
  ): void {
    this.stopPolling(); // Ensure no other polling is active

    const MAX_POLLS = 60; // 2 minutes max
    const POLL_INTERVAL = 2000; // 2 seconds
    let attempts = 0;

    const poll = async () => {
      if (attempts >= MAX_POLLS) {
        dispatch({
          type: 'SET_FILE_STATUS',
          payload: { type: 'error', message: 'Processing timed out.' },
        });
        this.stopPolling();
        return;
      }

      try {
        const response = await fetch('/api/documents/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId }),
        });

        if (!response.ok) {
          throw new Error('Status check failed');
        }

        const result = await response.json();

        if (result.status === 'ready') {
          dispatch({ type: 'SET_DOCUMENT', payload: result.document });
          dispatch({ type: 'SET_FILE_STATUS', payload: { type: 'ready' } });
          this.stopPolling();
        } else if (result.status === 'error') {
          const errorMessage = result.message || 'Document processing failed.';
          dispatch({
            type: 'SET_FILE_STATUS',
            payload: { type: 'error', message: errorMessage },
          });
          dispatch({
            type: 'SET_ERROR',
            payload: {
              type: 'server',
              message: errorMessage,
              retryable: false,
            },
          });
          this.stopPolling();
        } else {
          // still processing
          attempts++;
        }
      } catch (_error) {
        dispatch({
          type: 'SET_FILE_STATUS',
          payload: {
            type: 'error',
            message: 'Could not verify document status.',
          },
        });
        this.stopPolling();
      }
    };

    this.pollingIntervalId = setInterval(poll, POLL_INTERVAL);
  }

  private stopPolling(): void {
    if (this.pollingIntervalId) {
      clearInterval(this.pollingIntervalId);
      this.pollingIntervalId = null;
    }
  }

  /**
   * Handles the streaming chat response.
   */
  private async handleStreamingResponse(
    response: Response,
    dispatch: Dispatch<Action>
  ): Promise<void> {
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('No response body available');
    }

    let assistantMessage = '';
    const decoder = new TextDecoder();
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessagePlaceholder: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
    };

    dispatch({ type: 'ADD_MESSAGE', payload: assistantMessagePlaceholder });

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('0:')) {
            try {
              const textDelta = JSON.parse(line.slice(2));
              if (typeof textDelta === 'string') {
                assistantMessage += textDelta;
                dispatch({
                  type: 'UPDATE_MESSAGE',
                  payload: {
                    id: assistantMessageId,
                    updates: { content: assistantMessage },
                  },
                });
              }
            } catch (_e) {}
          }
        }
      }
    } finally {
      reader.releaseLock();
      dispatch({
        type: 'SET_CHAT_STATUS',
        payload: { type: 'awaiting_input' },
      });
    }
  }

  private categorizeError(error: unknown): ChatError['type'] {
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return 'cancelled';
      }
      if (error.message.includes('429')) {
        return 'rate_limit';
      }
      if (error.message.includes('5xx')) {
        return 'server';
      }
    }
    return 'unknown';
  }

  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      return error.message.includes('5xx') || error.message.includes('429');
    }
    return false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
