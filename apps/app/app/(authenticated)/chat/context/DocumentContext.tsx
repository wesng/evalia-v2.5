'use client';

import React, { createContext, useReducer, useCallback, useMemo, ReactNode } from 'react';
import {
  DocumentContextType,
  DocumentState,
  DocumentActions,
  DocumentContext as DocumentContextData,
} from '../types/message-store.types';

/**
 * Document Context Action Types
 */
enum DocumentActionType {
  SET_DOCUMENT = 'SET_DOCUMENT',
  REMOVE_DOCUMENT = 'REMOVE_DOCUMENT',
  SET_UPLOAD_STATE = 'SET_UPLOAD_STATE',
  CLEAR_UPLOAD_ERROR = 'CLEAR_UPLOAD_ERROR',
  RESET = 'RESET',
}

/**
 * Document Context Action Interfaces
 */
interface BaseAction {
  type: DocumentActionType;
}

interface SetDocumentAction extends BaseAction {
  type: DocumentActionType.SET_DOCUMENT;
  payload: DocumentContextData;
}

interface SetUploadStateAction extends BaseAction {
  type: DocumentActionType.SET_UPLOAD_STATE;
  payload: {
    uploading: boolean;
    error?: string;
    progress?: number;
  };
}

interface SimpleAction extends BaseAction {
  type: 
    | DocumentActionType.REMOVE_DOCUMENT
    | DocumentActionType.CLEAR_UPLOAD_ERROR
    | DocumentActionType.RESET;
}

type DocumentAction = SetDocumentAction | SetUploadStateAction | SimpleAction;

/**
 * Initial state for document context
 */
const INITIAL_STATE: DocumentState = {
  currentDocument: null,
  isUploading: false,
  uploadError: null,
  uploadProgress: 0,
};

/**
 * Document context reducer
 */
function documentReducer(state: DocumentState, action: DocumentAction): DocumentState {
  switch (action.type) {
    case DocumentActionType.SET_DOCUMENT: {
      return {
        ...state,
        currentDocument: action.payload,
        uploadError: null, // Clear any previous upload errors
      };
    }

    case DocumentActionType.REMOVE_DOCUMENT: {
      return {
        ...state,
        currentDocument: null,
        uploadError: null,
        uploadProgress: 0,
      };
    }

    case DocumentActionType.SET_UPLOAD_STATE: {
      const { uploading, error, progress } = action.payload;
      
      return {
        ...state,
        isUploading: uploading,
        uploadError: error || state.uploadError,
        uploadProgress: progress !== undefined ? progress : state.uploadProgress,
      };
    }

    case DocumentActionType.CLEAR_UPLOAD_ERROR: {
      return {
        ...state,
        uploadError: null,
      };
    }

    case DocumentActionType.RESET: {
      return INITIAL_STATE;
    }

    default:
      return state;
  }
}

/**
 * Document Context
 */
const DocumentContextReact = createContext<DocumentContextType | null>(null);

/**
 * Document Context Provider Props
 */
interface DocumentContextProviderProps {
  children: ReactNode;
}

/**
 * Document Context Provider Component
 * 
 * Manages document metadata and upload state separately from message state.
 * This separation allows for cleaner state management and prevents complex
 * synchronization issues.
 */
export function DocumentContextProvider({ children }: DocumentContextProviderProps) {
  const [state, dispatch] = useReducer(documentReducer, INITIAL_STATE);

  // Document operations
  const setDocument = useCallback((doc: DocumentContextData) => {
    console.log('[DocumentContext] Setting document:', {
      fileName: doc.fileName,
      documentId: doc.documentId,
      pages: doc.pages,
      characters: doc.characters,
    });
    
    dispatch({ 
      type: DocumentActionType.SET_DOCUMENT, 
      payload: doc 
    });
  }, []);

  const removeDocument = useCallback(() => {
    if (state.currentDocument) {
      console.log('[DocumentContext] Removing document:', state.currentDocument.fileName);
    }
    
    dispatch({ type: DocumentActionType.REMOVE_DOCUMENT });
  }, [state.currentDocument]);

  const setUploadState = useCallback((
    uploading: boolean, 
    error?: string, 
    progress?: number
  ) => {
    dispatch({
      type: DocumentActionType.SET_UPLOAD_STATE,
      payload: { uploading, error, progress },
    });
  }, []);

  const clearUploadError = useCallback(() => {
    dispatch({ type: DocumentActionType.CLEAR_UPLOAD_ERROR });
  }, []);

  const reset = useCallback(() => {
    console.log('[DocumentContext] Resetting document context');
    dispatch({ type: DocumentActionType.RESET });
  }, []);

  // Additional utility functions
  const utilities = useMemo(() => ({
    /**
     * Checks if a document is currently loaded
     */
    hasDocument: (): boolean => {
      return state.currentDocument !== null;
    },

    /**
     * Gets the current document file name
     */
    getDocumentName: (): string | null => {
      return state.currentDocument?.fileName || null;
    },

    /**
     * Gets the current document ID
     */
    getDocumentId: (): string | null => {
      return state.currentDocument?.documentId || null;
    },

    /**
     * Checks if the document context is busy (uploading)
     */
    isBusy: (): boolean => {
      return state.isUploading;
    },

    /**
     * Gets document metadata summary
     */
    getDocumentSummary: () => {
      if (!state.currentDocument) return null;
      
      return {
        name: state.currentDocument.fileName,
        id: state.currentDocument.documentId,
        pageCount: state.currentDocument.pages,
        characterCount: state.currentDocument.characters,
        url: state.currentDocument.documentUrl,
      };
    },

    /**
     * Validates the current document state
     */
    validateDocumentState: () => {
      const errors: string[] = [];
      const warnings: string[] = [];

      if (state.currentDocument) {
        if (!state.currentDocument.fileName) {
          errors.push('Document missing file name');
        }
        
        if (!state.currentDocument.documentId) {
          errors.push('Document missing ID');
        }
        
        if (!state.currentDocument.documentUrl) {
          errors.push('Document missing URL');
        }
        
        if (state.currentDocument.pages <= 0) {
          warnings.push('Document has zero or negative page count');
        }
        
        if (state.currentDocument.characters <= 0) {
          warnings.push('Document has zero or negative character count');
        }
      }

      return {
        valid: errors.length === 0,
        errors,
        warnings,
      };
    },

    /**
     * Checks if the upload is in progress
     */
    isUploading: (): boolean => {
      return state.isUploading;
    },

    /**
     * Checks if there's an upload error
     */
    hasUploadError: (): boolean => {
      return state.uploadError !== null;
    },

    /**
     * Gets upload progress percentage
     */
    getUploadProgress: (): number => {
      return Math.max(0, Math.min(100, state.uploadProgress));
    },
  }), [state]);

  // Memoize the context value to prevent unnecessary re-renders
  const contextValue = useMemo<DocumentContextType>(() => ({
    // State
    currentDocument: state.currentDocument,
    isUploading: state.isUploading,
    uploadError: state.uploadError,
    uploadProgress: state.uploadProgress,
    
    // Actions
    setDocument,
    removeDocument,
    setUploadState,
    clearUploadError,
    reset,
    
    // Utilities - directly include methods from utilities
    hasDocument: utilities.hasDocument,
    getDocumentName: utilities.getDocumentName,
    getDocumentId: utilities.getDocumentId,
    isBusy: utilities.isBusy,
    getDocumentSummary: utilities.getDocumentSummary,
    validateDocumentState: utilities.validateDocumentState,
    hasUploadError: utilities.hasUploadError,
    getUploadProgress: utilities.getUploadProgress,
  }), [
    state,
    setDocument,
    removeDocument,
    setUploadState,
    clearUploadError,
    reset,
    utilities,
  ]);

  return (
    <DocumentContextReact.Provider value={contextValue}>
      {children}
    </DocumentContextReact.Provider>
  );
}

/**
 * Hook to access the document context
 * 
 * @throws Error if used outside of DocumentContextProvider
 */
export function useDocumentContextHook(): DocumentContextType {
  const context = React.useContext(DocumentContextReact);
  
  if (!context) {
    throw new Error('useDocumentContextHook must be used within a DocumentContextProvider');
  }
  
  return context;
}

export { DocumentContextReact as DocumentContext }; 