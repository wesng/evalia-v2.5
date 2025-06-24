/**
 * Unified Message Store Types
 * 
 * Defines all TypeScript interfaces for the new single-source-of-truth
 * message state management architecture, replacing the complex 3-source
 * synchronization pattern.
 */

// Re-export the existing Message interface for compatibility
export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  parts?: Array<{
    type: 'text' | 'tool-invocation';
    text?: string;
    toolInvocation?: any;
  }>;
}

export interface ChatError {
  type:
    | 'network'
    | 'validation'
    | 'ai_service'
    | 'upload'
    | 'unknown'
    | 'cancelled'
    | 'rate_limit'
    | 'server';
  message: string;
  code?: string;
  retryable?: boolean;
}

export interface UploadState {
  isUploading: boolean;
  uploadProgress?: number;
  uploadError?: string | null;
}

export interface StreamingState {
  isStreaming: boolean;
  currentMessageId?: string;
  streamingContent?: string;
}

export interface DocumentContext {
  fileName: string;
  pages: number;
  characters: number;
  documentId: string;
  documentUrl: string;
}

/**
 * Core message store state - single source of truth for all chat messages
 */
export interface MessageStoreState {
  messages: Message[];
  isLoading: boolean;
  error: ChatError | null;
  uploadState: UploadState;
  streamingState: StreamingState;
  lastMessageTimestamp: number | null;
}

/**
 * Message store actions - all operations that can modify message state
 */
export interface MessageStoreActions {
  // Message operations
  addMessage: (message: Message) => void;
  addMessages: (messages: Message[]) => void;
  updateMessage: (id: string, updates: Partial<Message>) => void;
  removeMessage: (id: string) => void;
  clearMessages: () => void;
  
  // Loading state operations
  setLoading: (loading: boolean) => void;
  
  // Error operations
  setError: (error: ChatError | null) => void;
  clearError: () => void;
  
  // Upload state operations
  setUploadState: (state: Partial<UploadState>) => void;
  clearUploadState: () => void;
  
  // Streaming operations
  setStreamingState: (state: Partial<StreamingState>) => void;
  clearStreamingState: () => void;
  
  // Utility operations
  reset: () => void;
}

/**
 * Complete message store interface combining state and actions
 */
export interface MessageStore extends MessageStoreState, MessageStoreActions {}

/**
 * Document context state - manages document metadata only
 */
export interface DocumentState {
  currentDocument: DocumentContext | null;
  isUploading: boolean;
  uploadError: string | null;
  uploadProgress: number;
}

/**
 * Document context actions - operations for document management
 */
export interface DocumentActions {
  setDocument: (doc: DocumentContext) => void;
  removeDocument: () => void;
  setUploadState: (uploading: boolean, error?: string, progress?: number) => void;
  clearUploadError: () => void;
  reset: () => void;
}

/**
 * Document utility functions
 */
export interface DocumentUtilities {
  hasDocument: () => boolean;
  getDocumentName: () => string | null;
  getDocumentId: () => string | null;
  isBusy: () => boolean;
  getDocumentSummary: () => any;
  validateDocumentState: () => StateValidationResult;
  hasUploadError: () => boolean;
  getUploadProgress: () => number;
}

/**
 * Complete document context interface
 */
export interface DocumentContextType extends DocumentState, DocumentActions, DocumentUtilities {}

/**
 * Chat operations configuration
 */
export interface ChatOperationsConfig {
  apiEndpoint: string;
  documentApiEndpoint: string;
  maxRetries: number;
  retryDelay: number;
}

/**
 * Send message options
 */
export interface SendMessageOptions {
  content: string;
  documentContext?: DocumentContext;
  retryOnFailure?: boolean;
}

/**
 * Upload document options
 */
export interface UploadDocumentOptions {
  file: File;
  withQuery?: string;
  existingMessages?: Message[];
  onProgress?: (progress: number) => void;
}

/**
 * Chat operations result types
 */
export interface OperationResult<T = void> {
  success: boolean;
  data?: T;
  error?: ChatError;
}

/**
 * Message deduplication utility type
 */
export interface MessageWithTimestamp extends Message {
  timestamp: number;
}

/**
 * State validation result
 */
export interface StateValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
} 