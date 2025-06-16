'use client';

import { useChat } from '@ai-sdk/react';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Input } from '@repo/design-system/components/ui/input';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { Badge } from '@repo/design-system/components/ui/badge';
import { MessageCircle, Send, User, Bot, FileText, Upload, X } from 'lucide-react';
import { useState, useRef } from 'react';

interface DocumentContext {
  fileName: string;
  pages: number;
  characters: number;
  documentId: string;
  documentUrl: string;
}

export default function ChatPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documentContext, setDocumentContext] = useState<DocumentContext | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { messages, input, handleInputChange, handleSubmit, isLoading, error, setMessages } = useChat({
    api: '/api/chat',
    maxSteps: 1,
    body: documentContext ? { 
      documentId: documentContext.documentId,
      documentUrl: documentContext.documentUrl,
      documentContext: {
        fileName: documentContext.fileName,
        pages: documentContext.pages,
        characters: documentContext.characters
      }
    } : undefined,
  });

  const handleFileUpload = async (file: File, initialQuery?: string) => {
    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // Only add query if user actually provided one
      if (initialQuery && initialQuery.trim()) {
        formData.append('query', initialQuery.trim());
      }
      
      formData.append('messages', JSON.stringify(messages));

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
        // Handle the streaming response
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body available');

        let assistantMessage = '';
        const decoder = new TextDecoder();

        // Add user message to chat
        const userMessage = {
          id: Date.now().toString(),
          role: 'user' as const,
          content: initialQuery.trim(),
          parts: [{ type: 'text' as const, text: initialQuery.trim() }]
        };

        // Add assistant message placeholder
        const assistantMessageId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, userMessage]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === 'text-delta') {
                  assistantMessage += data.textDelta;
                  
                  // Update messages with streaming content
                  setMessages(prev => {
                    const existingAssistant = prev.find(m => m.id === assistantMessageId);
                    if (existingAssistant) {
                      return prev.map(m => 
                        m.id === assistantMessageId 
                          ? { ...m, content: assistantMessage, parts: [{ type: 'text', text: assistantMessage }] }
                          : m
                      );
                    } else {
                      return [...prev, {
                        id: assistantMessageId,
                        role: 'assistant' as const,
                        content: assistantMessage,
                        parts: [{ type: 'text' as const, text: assistantMessage }]
                      }];
                    }
                  });
                }
              } catch (e) {
                // Ignore parsing errors for partial chunks
              }
            }
          }
        }
      } else {
        // No initial query - just a document upload, handle JSON response
        const result = await response.json();
        console.log('[Chat] Document uploaded successfully:', result.message);
      }

    } catch (error) {
      console.error('[Chat] Document upload failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setUploadError(errorMessage);
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // If user has typed a message, use it as the initial query
    const initialQuery = input.trim() || undefined;
    
    // Clear the form input immediately if we're using it as initial query
    if (initialQuery) {
      handleInputChange({ target: { value: '' } } as React.ChangeEvent<HTMLInputElement>);
    }
    
    handleFileUpload(file, initialQuery);
    
    // Reset the file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveDocument = () => {
    setDocumentContext(null);
    setUploadError(null);
    // Keep the conversation but future messages will use regular chat API
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex justify-center items-center min-h-screen p-4">
      <Card className="w-full max-w-4xl h-[80vh] flex flex-col">
        <CardHeader className="flex-shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="w-6 h-6" />
              Collaborative AI for Procurement
            </CardTitle>
            
            <div className="flex items-center gap-2">
              {documentContext && (
                <>
                  <Badge variant="outline" className="flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {documentContext.fileName}
                  </Badge>
                  <Badge variant="outline">{documentContext.pages} pages</Badge>
                  <Button variant="ghost" size="sm" onClick={handleRemoveDocument}>
                    <X className="w-4 h-4" />
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" onClick={handleUploadClick}>
                <Upload className="w-4 h-4 mr-1" />
                {documentContext ? 'New Document' : 'Upload Document'}
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 flex flex-col space-y-4">
          {/* Upload Error */}
          {uploadError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600 text-sm">{uploadError}</p>
              <Button variant="outline" size="sm" onClick={() => setUploadError(null)} className="mt-2">
                Dismiss
              </Button>
            </div>
          )}

          {/* Loading state */}
          {isUploading && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin"></div>
                <div>
                  <p className="text-blue-700 font-medium">Processing document...</p>
                  <p className="text-blue-600 text-sm">Extracting text and preparing for analysis.</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Messages Area */}
          <ScrollArea className="flex-1 border rounded-lg p-4">
            <div className="space-y-4">
              {messages.length === 0 && !documentContext && (
                <div className="text-center text-muted-foreground py-8">
                  <Bot className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Start a conversation! Upload a document for analysis or ask me anything.</p>
                  <Button variant="outline" onClick={handleUploadClick} className="mt-4">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Document
                  </Button>
                </div>
              )}
              
              {messages.length === 0 && documentContext && !isUploading && (
                <div className="text-center text-muted-foreground py-8">
                  <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Document loaded! Ask me anything about its contents.</p>
                </div>
              )}
              
              {messages.map(message => (
                <div key={message.id} className="flex gap-3">
                  <div className="flex-shrink-0">
                    {message.role === 'user' ? (
                      <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                        <User className="w-4 h-4 text-white" />
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                        <Bot className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {message.role === 'user' ? 'You' : 'AI Assistant'}
                      </span>
                    </div>
                    <div className="prose prose-sm max-w-none">
                      {message.parts.map((part, i) => {
                        switch (part.type) {
                          case 'text':
                            return (
                              <div key={`${message.id}-${i}`} className="whitespace-pre-wrap">
                                {part.text}
                              </div>
                            );
                          case 'tool-invocation':
                            return (
                              <pre key={`${message.id}-${i}`} className="bg-gray-100 p-2 rounded text-xs">
                                {JSON.stringify(part.toolInvocation, null, 2)}
                              </pre>
                            );
                          default:
                            return null;
                        }
                      })}
                    </div>
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">Collaborative AI for Procurement</span>
                    </div>
                    <div className="flex items-center space-x-1 mt-2">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
          
          {/* Input Form */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={input}
              placeholder={
                documentContext 
                  ? "Ask questions about the document..." 
                  : "Ask me anything, or upload a document for analysis..."
              }
              onChange={handleInputChange}
              disabled={isLoading || isUploading}
              className="flex-1"
            />
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleUploadClick}
              disabled={isLoading || isUploading}
              size="icon"
            >
              <Upload className="w-4 h-4" />
            </Button>
            <Button 
              type="submit" 
              disabled={isLoading || isUploading || !input.trim()} 
              size="icon"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileSelect}
            className="hidden"
          />
        </CardContent>

        {error && (
          <div className="mx-6 mb-4 bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600 text-sm">Error: {error.message}</p>
          </div>
        )}
      </Card>
    </div>
  );
} 