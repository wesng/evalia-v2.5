import {
  Message,
  ChatError,
  DocumentContext,
  SendMessageOptions,
  UploadDocumentOptions,
  OperationResult,
  ChatOperationsConfig,
} from '../types/message-store.types';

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
    messageStore: {
      addMessage: (message: Message) => void;
      updateMessage: (id: string, updates: Partial<Message>) => void;
      setLoading: (loading: boolean) => void;
      setError: (error: ChatError | null) => void;
      clearError: () => void;
      messages: Message[];
    }
  ): Promise<OperationResult> {
    const { content, documentContext, retryOnFailure = true } = options;

    // Validate input
    if (!content.trim()) {
      const error: ChatError = {
        type: 'validation',
        message: 'Message content cannot be empty',
        retryable: false,
      };
      messageStore.setError(error);
      return { success: false, error };
    }

    // Clear any previous errors
    messageStore.clearError();
    messageStore.setLoading(true);

    try {
      // Create user message
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content: content.trim(),
        parts: [{ type: 'text', text: content.trim() }],
      };

      messageStore.addMessage(userMessage);

      // Prepare request body
      const requestBody = {
        messages: [...messageStore.messages, userMessage],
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
          error: { message: `Request failed with status ${response.status}` }
        }));
        
        throw new Error(errorData.error?.message || `Request failed with status ${response.status}`);
      }

      // Handle streaming response
      await this.handleStreamingResponse(response, messageStore);

      messageStore.setLoading(false);
      return { success: true };

    } catch (error) {
      messageStore.setLoading(false);

      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled
        return { success: false, error: { type: 'unknown', message: 'Request cancelled' } };
      }

      const chatError: ChatError = {
        type: this.categorizeError(error),
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        retryable: this.isRetryableError(error),
      };

      messageStore.setError(chatError);

      // Retry if appropriate
      if (retryOnFailure && chatError.retryable) {
        console.log('[ChatOperations] Retrying failed request...');
        await this.delay(this.config.retryDelay);
        return this.sendMessage({ ...options, retryOnFailure: false }, messageStore);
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
    documentStore: {
      setUploadState: (uploading: boolean, error?: string, progress?: number) => void;
      setDocument: (doc: DocumentContext) => void;
    },
    messageStore?: {
      addMessage: (message: Message) => void;
      updateMessage: (id: string, updates: Partial<Message>) => void;
      setLoading: (loading: boolean) => void;
      setError: (error: ChatError | null) => void;
      clearError: () => void;
      messages: Message[];
    }
  ): Promise<OperationResult<DocumentContext>> {
    const { file, withQuery, existingMessages = [], onProgress } = options;

    // Validate file
    if (!file || file.type !== 'application/pdf') {
      const error: ChatError = {
        type: 'validation',
        message: 'Only PDF files are supported',
        retryable: false,
      };
      documentStore.setUploadState(false, error.message);
      return { success: false, error };
    }

    documentStore.setUploadState(true, undefined, 0);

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
          error: 'Upload failed' 
        }));
        throw new Error(errorData.error || `Upload failed with status ${response.status}`);
      }

      // Extract document metadata from response headers
      const documentId = response.headers.get('X-Document-Id') || 'unknown';
      const pages = parseInt(response.headers.get('X-Document-Pages') || '0');
      const characters = parseInt(response.headers.get('X-Document-Characters') || '0');
      const documentUrl = response.headers.get('X-Document-Url') || '';

      const documentContext: DocumentContext = {
        fileName: file.name,
        documentId,
        documentUrl,
        pages,
        characters,
      };

      // Update document store
      documentStore.setUploadState(false, undefined, 100);
      documentStore.setDocument(documentContext);

      // Handle query processing if present
      if (withQuery && messageStore) {
        await this.handleDocumentStreamingResponse(response, messageStore, withQuery);
      }

      return { success: true, data: documentContext };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      documentStore.setUploadState(false, errorMessage, 0);

      const chatError: ChatError = {
        type: this.categorizeError(error),
        message: errorMessage,
        retryable: this.isRetryableError(error),
      };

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
    messageStore: {
      addMessage: (message: Message) => void;
      updateMessage: (id: string, updates: Partial<Message>) => void;
    }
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

    messageStore.addMessage(assistantMessagePlaceholder);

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
                
                messageStore.updateMessage(assistantMessageId, {
                  content: assistantMessage,
                  parts: [{ type: 'text', text: assistantMessage }],
                });
              }
            } catch (e) {
              console.warn('[ChatOperations] Failed to parse streaming chunk:', line);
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
    messageStore: {
      addMessage: (message: Message) => void;
      updateMessage: (id: string, updates: Partial<Message>) => void;
    },
    query: string
  ): Promise<void> {
    // Create user message for the query
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: query,
      parts: [{ type: 'text', text: query }],
    };

    messageStore.addMessage(userMessage);

    // Handle the streaming response
    await this.handleStreamingResponse(response, messageStore);
  }

  /**
   * Categorizes error types for better handling
   */
  private categorizeError(error: unknown): ChatError['type'] {
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('fetch')) {
        return 'network';
      }
      if (error.message.includes('validation') || error.message.includes('invalid')) {
        return 'validation';
      }
      if (error.message.includes('AI') || error.message.includes('model')) {
        return 'ai_service';
      }
      if (error.message.includes('upload')) {
        return 'upload';
      }
    }
    return 'unknown';
  }

  /**
   * Determines if an error is retryable
   */
  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      // Network errors are usually retryable
      if (error.message.includes('network') || error.message.includes('timeout')) {
        return true;
      }
      // Validation errors are not retryable
      if (error.message.includes('validation')) {
        return false;
      }
    }
    return true; // Default to retryable for unknown errors
  }

  /**
   * Utility method for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
} 