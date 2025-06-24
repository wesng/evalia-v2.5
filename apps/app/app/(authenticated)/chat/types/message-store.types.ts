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
 * Unified Chat State - replaces MessageStoreState and DocumentState
 * This is the single source of truth for the entire chat UI.
 */
export interface UnifiedChatState {
  messages: Message[];
  document: DocumentContext | null;
  
  // Status for file-related operations
  fileStatus: {
    type: 'idle' | 'uploading' | 'processing' | 'ready' | 'error';
    progress: number; // 0-100 for upload, ignored otherwise
    message: string | null;
  };

  // Status for chat-related operations
  chatStatus: {
    type: 'idle' | 'awaiting_input' | 'sending' | 'streaming';
    message: string | null;
  };
  
  // A single, unified error field
  error: ChatError | null;
}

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