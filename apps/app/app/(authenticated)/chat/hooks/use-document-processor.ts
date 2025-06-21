import { useState, useCallback } from 'react';
import { Message } from './use-custom-chat';

export interface DocumentContext {
  fileName: string;
  pages: number;
  characters: number;
  documentId: string;
  documentUrl: string;
}

export const useDocumentProcessor = () => {
  const [documentContext, setDocumentContext] = useState<DocumentContext | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [documentMessages, setDocumentMessages] = useState<Message[]>([]);

  const processDocument = useCallback(async (
    file: File, 
    initialQuery?: string,
    existingMessages: Message[] = []
  ): Promise<Message[]> => {
    setIsUploading(true);
    setUploadError(null);
    setDocumentMessages([]);

    if (initialQuery && initialQuery.trim()) {
      setIsProcessing(true);
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      if (initialQuery && initialQuery.trim()) {
        formData.append('query', initialQuery.trim());
      }
      
      formData.append('messages', JSON.stringify(existingMessages));

      const response = await fetch('/api/document-chat', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error occurred' }));
        throw new Error(errorData.error || `Upload failed with status ${response.status}`);
      }

      // Extract metadata from headers
      const documentId = response.headers.get('X-Document-Id') || 'unknown';
      const pages = parseInt(response.headers.get('X-Document-Pages') || '0');
      const characters = parseInt(response.headers.get('X-Document-Characters') || '0');
      const documentUrl = response.headers.get('X-Document-Url') || '';

      setDocumentContext({
        fileName: file.name,
        pages,
        characters,
        documentId,
        documentUrl,
      });

      // Only process streaming response if there was an initial query
      if (initialQuery && initialQuery.trim()) {
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body available');

        let assistantMessage = '';
        const decoder = new TextDecoder();

        // Create user message
        const userMessage: Message = {
          id: Date.now().toString(),
          role: 'user',
          content: initialQuery.trim(),
          parts: [{ type: 'text', text: initialQuery.trim() }]
        };

        // Create assistant message placeholder
        const assistantMessageId = (Date.now() + 1).toString();
        const assistantMessagePlaceholder: Message = {
          id: assistantMessageId,
          role: 'assistant',
          content: '',
          parts: [{ type: 'text', text: '' }]
        };

        // Set initial messages
        const initialMessages = [userMessage, assistantMessagePlaceholder];
        setDocumentMessages(initialMessages);

        // Process streaming response
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            // CRITICAL FIX: Handle AI SDK streaming format instead of custom format
            // AI SDK sends: 0:"Hello" format, not data: {"type":"text-delta"} format
            if (line.startsWith('0:')) {
              try {
                // Extract the JSON string after "0:"
                const jsonStr = line.slice(2);
                const textDelta = JSON.parse(jsonStr);
                
                if (typeof textDelta === 'string') {
                  assistantMessage += textDelta;
                  
                  // Update assistant message
                  setDocumentMessages(prev => prev.map(m => 
                    m.id === assistantMessageId 
                      ? { ...m, content: assistantMessage, parts: [{ type: 'text', text: assistantMessage }] }
                      : m
                  ));
                }
              } catch (e) {
                // Ignore parsing errors for partial chunks
                console.warn('[DocumentProcessor] Failed to parse streaming chunk:', line, e);
              }
            }
            
            // Also handle completion events
            if (line.startsWith('d:') || line.startsWith('e:')) {
              try {
                const jsonStr = line.slice(2);
                const eventData = JSON.parse(jsonStr);
                
                if (eventData.finishReason) {
                  console.log('[DocumentProcessor] Stream completed:', eventData.finishReason);
                  // Stream is complete, final content should already be set
                }
              } catch (e) {
                // Ignore parsing errors for completion events
              }
            }
          }
        }

        // Return the completed messages
        return [
          userMessage,
          {
            ...assistantMessagePlaceholder,
            content: assistantMessage,
            parts: [{ type: 'text', text: assistantMessage }]
          }
        ];
      } else {
        // No initial query - just document upload
        const result = await response.json();
        console.log('[DocumentProcessor] Document uploaded successfully:', result.message);
        return [];
      }

    } catch (error) {
      console.error('[DocumentProcessor] Error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setUploadError(errorMessage);
      throw error;
    } finally {
      setIsUploading(false);
      setIsProcessing(false);
    }
  }, []);

  const removeDocument = useCallback(() => {
    setDocumentContext(null);
    setUploadError(null);
    setDocumentMessages([]);
  }, []);

  const clearMessages = useCallback(() => {
    setDocumentMessages([]);
  }, []);

  return {
    documentContext,
    isUploading,
    isProcessing,
    uploadError,
    documentMessages,
    processDocument,
    removeDocument,
    clearMessages
  };
}; 