import type { Dispatch } from 'react';
import {
  Message,
  ChatError,
  DocumentContext,
  SendMessageOptions,
  UploadDocumentOptions,
  OperationResult,
  ChatOperationsConfig,
} from '../types/message-store.types';
import type { Action, UnifiedChatState } from '../state/chat-store';

/**
 * Default configuration for chat operations
 */
const DEFAULT_CONFIG: ChatOperationsConfig = {
  apiEndpoint: '/api/chat',
  documentApiEndpoint: '/api/document-chat',
  maxRetries: 3,
  retryDelay: 1000, // milliseconds
};

/**
 * Chat Operations Service
 * 
 * Centralizes all chat and document operations, replacing the complex
 * state synchronization between multiple hooks. This service coordinates
 * API calls, streaming responses, and state updates.
 */
export class ChatOperationsService {
  private config: ChatOperationsConfig;
  private abortController: AbortController | null = null;

  constructor(config?: Partial<ChatOperationsConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Sends a chat message and handles streaming response
   */
  async sendMessage(
    options: SendMessageOptions,
    dispatch: Dispatch<Action>,
    state: UnifiedChatState,
  ): Promise<OperationResult> {
    const { content, retryOnFailure = true } = options;
    const documentContext = state.document;

    // Validate input
    if (!content.trim()) {
      const error: ChatError = {
        type: 'validation',
        message: 'Message content cannot be empty',
        retryable: false,
      };
      dispatch({ type: 'SET_ERROR', payload: error });
      return { success: false, error };
    }

    // Clear any previous errors and set operation status
    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({
      type: 'SET_OPERATION',
      payload: { type: 'processing', message: 'Processing message...' },
    });

    try {
      // Create user message
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: content.trim(),
        parts: [{ type: 'text', text: content.trim() }],
      };

      dispatch({ type: 'ADD_MESSAGE', payload: userMessage });

      // Prepare request body
      const requestBody = {
        messages: [...state.messages, userMessage],
        ...(documentContext && {
          documentId: documentContext.documentId,
          documentUrl: documentContext.documentUrl,
          documentContext: {
            fileName: documentContext.fileName,
            pages: documentContext.pages,
            characters: documentContext.characters,
          },
        }),
      };

      // Create abort controller for this request
      this.abortController = new AbortController();

      // Make API request
      const response = await fetch(this.config.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          error: { message: `Request failed with status ${response.status}` },
        }));

        throw new Error(
          errorData.error?.message ||
            `Request failed with status ${response.status}`,
        );
      }

      // Handle streaming response
      await this.handleStreamingResponse(response, dispatch);

      dispatch({ type: 'SET_OPERATION', payload: { type: 'idle' } });
      return { success: true };
    } catch (error) {
      dispatch({ type: 'SET_OPERATION', payload: { type: 'idle' } });

      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled
        return {
          success: false,
          error: { type: 'unknown', message: 'Request cancelled' },
        };
      }

      const chatError: ChatError = {
        type: this.categorizeError(error),
        message:
          error instanceof Error ? error.message : 'Unknown error occurred',
        retryable: this.isRetryableError(error),
      };

      dispatch({ type: 'SET_ERROR', payload: chatError });

      // Retry if appropriate
      if (retryOnFailure && chatError.retryable) {
        console.log('[ChatOperations] Retrying failed request...');
        await this.delay(this.config.retryDelay);
        return this.sendMessage({ ...options, retryOnFailure: false }, dispatch, state);
      }

      return { success: false, error: chatError };
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Uploads a document and optionally processes a query
   */
  async uploadDocument(
    options: UploadDocumentOptions,
    dispatch: Dispatch<Action>,
    state: UnifiedChatState,
  ): Promise<OperationResult<DocumentContext>> {
    const { file, withQuery, onProgress } = options;
    const existingMessages = state.messages;

    // Validate file
    if (!file || file.type !== 'application/pdf') {
      const error: ChatError = {
        type: 'validation',
        message: 'Only PDF files are supported',
        retryable: false,
      };
      dispatch({ type: 'SET_ERROR', payload: error });
      return { success: false, error };
    }

    dispatch({ type: 'SET_ERROR', payload: null });
    dispatch({
      type: 'SET_OPERATION',
      payload: {
        type: 'uploading',
        message: `Uploading ${file.name}...`,
        progress: 0,
      },
    });

    try {
      // Prepare form data
      const formData = new FormData();
      formData.append('file', file);

      if (withQuery) {
        formData.append('query', withQuery);
        formData.append('messages', JSON.stringify(existingMessages));
      }

      // Create abort controller for upload
      this.abortController = new AbortController();

      // Make upload request
      const response = await fetch(this.config.documentApiEndpoint, {
        method: 'POST',
        body: formData,
        signal: this.abortController.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({
          error: 'Upload failed',
        }));
        throw new Error(
          errorData.error || `Upload failed with status ${response.status}`,
        );
      }

      // Extract document metadata from response headers
      const documentId = response.headers.get('X-Document-Id') || 'unknown';
      const pages = parseInt(response.headers.get('X-Document-Pages') || '0');
      const characters =
        parseInt(response.headers.get('X-Document-Characters') || '0');
      const documentUrl = response.headers.get('X-Document-Url') || '';

      const documentContext: DocumentContext = {
        fileName: file.name,
        documentId,
        documentUrl,
        pages,
        characters,
      };

      // Update document store
      dispatch({ type: 'SET_DOCUMENT', payload: documentContext });
      dispatch({
        type: 'SET_OPERATION',
        payload: {
          type: 'uploading',
          message: 'Processing complete.',
          progress: 100,
        },
      });

      // Handle query processing if present
      if (withQuery) {
        await this.handleDocumentStreamingResponse(response, dispatch, withQuery);
      }
      
      dispatch({ type: 'SET_OPERATION', payload: { type: 'idle' } });
      return { success: true, data: documentContext };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Upload failed';
      const chatError: ChatError = {
        type: this.categorizeError(error),
        message: errorMessage,
        retryable: this.isRetryableError(error),
      };

      dispatch({ type: 'SET_ERROR', payload: chatError });
      dispatch({ type: 'SET_OPERATION', payload: { type: 'idle' } });

      return { success: false, error: chatError };
    } finally {
      this.abortController = null;
    }
  }

  /**
   * Cancels any ongoing operation
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Handles streaming response for regular chat
   */
  private async handleStreamingResponse(
    response: Response,
    dispatch: Dispatch<Action>,
  ): Promise<void> {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body available');

    let assistantMessage = '';
    const decoder = new TextDecoder();

    // Create assistant message placeholder
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessagePlaceholder: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      parts: [{ type: 'text', text: '' }],
    };

    dispatch({ type: 'ADD_MESSAGE', payload: assistantMessagePlaceholder });

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('0:')) {
            try {
              const jsonStr = line.slice(2);
              const textDelta = JSON.parse(jsonStr);

              if (typeof textDelta === 'string') {
                assistantMessage += textDelta;

                dispatch({
                  type: 'UPDATE_MESSAGE',
                  payload: {
                    id: assistantMessageId,
                    updates: {
                      content: assistantMessage,
                      parts: [{ type: 'text', text: assistantMessage }],
                    },
                  },
                });
              }
            } catch (e) {
              console.warn(
                '[ChatOperations] Failed to parse streaming chunk:',
                line,
              );
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Handles streaming response for document chat
   */
  private async handleDocumentStreamingResponse(
    response: Response,
    dispatch: Dispatch<Action>,
    query: string,
  ): Promise<void> {
    // Create user message for the query
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: query,
      parts: [{ type: 'text', text: query }],
    };

    dispatch({ type: 'ADD_MESSAGE', payload: userMessage });

    // Handle the streaming response
    await this.handleStreamingResponse(response, dispatch);
  }

  /**
   * Categorizes error types for better handling
   */
  private categorizeError(error: unknown): ChatError['type'] {
    if (error instanceof Error) {
      if (error.name === 'AbortError') return 'cancelled';
      if (error.message.includes('429')) return 'rate_limit';
      if (error.message.includes('5xx')) return 'server';
    }
    return 'unknown';
  }

  /**
   * Determines if an error is retryable
   */
  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      return error.message.includes('5xx') || error.message.includes('429');
    }
    return false;
  }

  /**
   * Utility method for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
} 