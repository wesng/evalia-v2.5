'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent } from '@repo/design-system/components/ui/card';
import { Input } from '@repo/design-system/components/ui/input';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { useChat } from 'ai/react';
import { Loader2, Send, Upload } from 'lucide-react';
import React, { useRef, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { MessageWithCitations } from './MessageWithCitations';

interface DocumentContext {
  content: string;
  title: string;
  metadata?: Record<string, any>;
}

interface ChatInterfaceProps {
  documentContext?: DocumentContext;
  onUpload?: (file: File) => void;
  isUploading?: boolean;
  uploadError?: string;
}

export function ChatInterface({
  documentContext,
  onUpload,
  isUploading = false,
  uploadError,
}: ChatInterfaceProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    setInput,
  } = useChat({
    api: '/api/chat',
    body: documentContext ? { documentContext } : undefined,
    onError: (error) => {
      console.error('Chat error:', error);
      toast.error('Failed to send message. Please try again.');
    },
    onFinish: (message) => {
      // Ensure final scroll to bottom when streaming completes
      setTimeout(() => {
        if (isNearBottom()) {
          scrollToBottom();
        }
      }, 50);
    },
  });

  // Auto-scroll logic with reduced threshold for smoother experience
  const isNearBottom = useCallback(() => {
    if (!scrollAreaRef.current) return true;
    
    const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current;
    const threshold = 50; // Reduced from 100px for more responsive scrolling
    return scrollHeight - scrollTop - clientHeight < threshold;
  }, []);

  const scrollToBottom = useCallback(() => {
    if (!scrollAreaRef.current) return;
    
    // Use instant scrolling during streaming for better performance
    scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
  }, []);

  // Auto-scroll when messages change, but only if user is near bottom
  useEffect(() => {
    if (isNearBottom()) {
      scrollToBottom();
    }
  }, [messages, isNearBottom, scrollToBottom]);

  // Auto-scroll during streaming when new content appears
  useEffect(() => {
    if (isLoading && isNearBottom()) {
      scrollToBottom();
    }
  }, [isLoading, messages, isNearBottom, scrollToBottom]);

  // Handle file upload
  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file || !onUpload) return;

      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
      ];

      if (!allowedTypes.includes(file.type)) {
        toast.error('Please upload a PDF, DOCX, or TXT file');
        return;
      }

      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        toast.error('File size must be less than 10MB');
        return;
      }

      onUpload(file);
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [onUpload]
  );

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Show upload error as toast
  useEffect(() => {
    if (uploadError) {
      toast.error(uploadError);
    }
  }, [uploadError]);

  return (
    <div className="flex h-full max-h-screen flex-col">
      {/* Document context indicator */}
      {documentContext && (
        <div className="border-b bg-muted/30 px-4 py-2">
          <p className="text-sm text-muted-foreground">
            Analyzing: <span className="font-medium">{documentContext.title}</span>
          </p>
        </div>
      )}

      {/* Messages area */}
      <ScrollArea ref={scrollAreaRef} className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 && !documentContext && (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                <Upload className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="text-lg font-semibold">Welcome to Document Chat</h3>
                <p className="text-sm text-muted-foreground">
                  Upload a document to start analyzing and asking questions
                </p>
              </CardContent>
            </Card>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-4 py-2 ${
                  message.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted'
                }`}
              >
                {message.role === 'user' ? (
                  <p className="text-sm">{message.content}</p>
                ) : (
                  <MessageWithCitations 
                    data={{
                      id: message.id,
                      content: message.content,
                      role: message.role as 'assistant',
                    }}
                    isStreaming={isLoading && message === messages[messages.length - 1]}
                  />
                )}
              </div>
            </div>
          ))}

          {/* Streaming indicator */}
          {isLoading && (
            <div className="flex justify-start">
              <div className="flex items-center space-x-2 rounded-lg bg-muted px-4 py-2">
                <Loader2 className="h-4 w-4 animate-spin" data-testid="streaming-loader" />
                <span className="text-sm text-muted-foreground">AI is thinking...</span>
              </div>
            </div>
          )}

          {/* Error display */}
          {error && (
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-lg bg-destructive/10 px-4 py-2 text-destructive">
                <p className="text-sm">Error: {error.message}</p>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input area */}
      <div className="border-t bg-background p-4">
        <form onSubmit={handleSubmit} className="flex space-x-2">
          <div className="flex-1">
            <Input
              ref={inputRef}
              value={input}
              onChange={handleInputChange}
              placeholder={
                documentContext
                  ? 'Ask questions about your document...'
                  : 'Upload a document first or type a message...'
              }
              disabled={isLoading}
              className="w-full"
            />
          </div>
          
          {onUpload && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="shrink-0"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                onChange={handleFileSelect}
                className="hidden"
              />
            </>
          )}
          
          <Button
            type="submit"
            size="icon"
            disabled={isLoading || !input.trim()}
            className="shrink-0"
            aria-label="Send message"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
} 