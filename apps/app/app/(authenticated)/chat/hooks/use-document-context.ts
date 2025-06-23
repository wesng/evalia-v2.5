import { useDocumentContextHook } from '../context/DocumentContext';
import { DocumentContextType } from '../types/message-store.types';

/**
 * Document Context Hook
 * 
 * Provides access to the document context. This is a simplified
 * wrapper that directly exposes the context without additional
 * complexity that was causing circular dependencies.
 */
export function useDocumentContext(): DocumentContextType {
  return useDocumentContextHook();
}

/**
 * Hook for accessing only document state (read-only)
 */
export function useDocumentState() {
  const context = useDocumentContext();
  
  return {
    currentDocument: context.currentDocument,
    isUploading: context.isUploading,
    uploadError: context.uploadError,
    uploadProgress: context.uploadProgress,
    hasDocument: context.hasDocument(),
    displayName: context.getDocumentName() || 'No document',
    isBusy: context.isBusy(),
  };
}

/**
 * Hook for accessing only document actions
 */
export function useDocumentActions() {
  const context = useDocumentContext();
  
  return {
    setDocument: context.setDocument,
    removeDocument: context.removeDocument,
    setUploadState: context.setUploadState,
    clearUploadError: context.clearUploadError,
    reset: context.reset,
  };
} 