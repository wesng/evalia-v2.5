'use client';

import { useChat, type Message } from '@ai-sdk/react';
import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Input } from '@repo/design-system/components/ui/input';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { Badge } from '@repo/design-system/components/ui/badge';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { MessageCircle, Send, User, Bot, FileText, Paperclip, X, Copy, Check, ChevronDown, Folder, Upload } from 'lucide-react';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';

interface DocumentContext {
  fileName: string;
  pages: number;
  characters: number;
  documentId: string;
  documentUrl: string;
}

export default function ChatPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [documentContext, setDocumentContext] = useState<DocumentContext | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [isProcessingFileUpload, setIsProcessingFileUpload] = useState(false);
  const [documentChatMessages, setDocumentChatMessages] = useState<Message[]>([]);
  
  // Enhanced scroll state management
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const lastScrollTopRef = useRef(0);
  const isScrollingProgrammaticallyRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousMessageCountRef = useRef(0);

  // Memoize the body to prevent useChat re-initialization causing ghost loading states
  const chatBody = useMemo(() => {
    if (!documentContext) return undefined;
    return {
      documentId: documentContext.documentId,
      documentUrl: documentContext.documentUrl,
      documentContext: {
        fileName: documentContext.fileName,
        pages: documentContext.pages,
        characters: documentContext.characters
      }
    };
  }, [documentContext]);

  const { messages, input, handleInputChange, handleSubmit, isLoading: useChatIsLoading, error, setMessages } = useChat({
    api: '/api/chat',
    maxSteps: 1,
    body: chatBody,
  });

  // Computed loading state that excludes file upload processing
  const isLoading = useChatIsLoading && !isProcessingFileUpload;

  // Unified messages array combining regular chat and document chat
  const allMessages = [...messages, ...documentChatMessages];

  // Sync document chat messages to regular chat when processing is complete
  useEffect(() => {
    if (!isProcessingFileUpload && documentChatMessages.length > 0) {
      // Transfer document chat messages to regular chat
      setMessages(prev => [...prev, ...documentChatMessages]);
      setDocumentChatMessages([]);
    }
  }, [isProcessingFileUpload, documentChatMessages, setMessages]);

  const handleFileUpload = async (file: File, initialQuery?: string) => {
    setIsUploading(true);
    setUploadError(null);
    if (initialQuery && initialQuery.trim()) {
      setIsProcessingFileUpload(true);
    }

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      // Only add query if user actually provided one
      if (initialQuery && initialQuery.trim()) {
        formData.append('query', initialQuery.trim());
      }
      
      formData.append('messages', JSON.stringify(allMessages));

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

        // Add assistant message placeholder immediately
        const assistantMessageId = (Date.now() + 1).toString();
        const assistantMessagePlaceholder = {
          id: assistantMessageId,
          role: 'assistant' as const,
          content: '',
          parts: [{ type: 'text' as const, text: '' }]
        };

        // Use separate state for document chat to avoid useChat hook interference
        setDocumentChatMessages(prev => [...prev, userMessage, assistantMessagePlaceholder]);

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
                  
                  // Update only the assistant message content in document chat
                  setDocumentChatMessages(prev => {
                    return prev.map(m => 
                      m.id === assistantMessageId 
                        ? { ...m, content: assistantMessage, parts: [{ type: 'text', text: assistantMessage }] }
                        : m
                    );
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
      setIsProcessingFileUpload(false);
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



  const handleWorkspaceUpload = () => {
    // Mock functionality for workspace upload
    toast.info("Coming Soon", {
      description: "Workspace document integration is currently in development. This feature will allow you to access shared company documents directly from the chat interface.",
      duration: 4000,
    });
    
    // Analytics/telemetry (mock)
    if (typeof window !== 'undefined' && (window as any).analytics) {
      (window as any).analytics.track('file_upload_workspace', {
        source: 'chat_interface',
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleDeviceUpload = () => {
    fileInputRef.current?.click();
    
    // Analytics/telemetry
    if (typeof window !== 'undefined' && (window as any).analytics) {
      (window as any).analytics.track('file_upload_device', {
        source: 'chat_interface', 
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleCopyMessage = async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit(event as any);
    }
  };

  // Enhanced scroll management system
  const scrollToBottom = useCallback((force: boolean = false) => {
    const container = scrollContainerRef.current;
    if (!container) return;

    isScrollingProgrammaticallyRef.current = true;
    
    if (force) {
      // Immediate scroll for user-initiated actions
      container.scrollTop = container.scrollHeight;
      setIsUserScrolling(false);
      setShowScrollToBottom(false);
    } else {
      // Smooth scroll for auto-scroll behavior
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }

    // Reset programmatic scroll flag after animation
    setTimeout(() => {
      isScrollingProgrammaticallyRef.current = false;
    }, 300);
  }, []);

  const checkScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const scrollBottom = scrollHeight - scrollTop - clientHeight;
    const isNearBottom = scrollBottom <= 50; // 50px tolerance for "at bottom"
    const hasScrolled = scrollTop > 100; // Show button only after significant scroll

    // Don't update state during programmatic scrolling
    if (isScrollingProgrammaticallyRef.current) return;

    // Update scroll states
    if (isNearBottom) {
      setIsUserScrolling(false);
      setShowScrollToBottom(false);
    } else {
      if (!isUserScrolling && Math.abs(scrollTop - lastScrollTopRef.current) > 10) {
        setIsUserScrolling(true);
      }
      setShowScrollToBottom(hasScrolled && !isNearBottom);
    }

    lastScrollTopRef.current = scrollTop;
  }, [isUserScrolling]);

  const handleScroll = useCallback(() => {
    // Clear any existing timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    // Debounce scroll position checks to avoid excessive state updates
    scrollTimeoutRef.current = setTimeout(checkScrollPosition, 16); // ~60fps
  }, [checkScrollPosition]);

  // Auto-resize textarea based on content
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = '2.5rem';
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = Math.min(scrollHeight, 128) + 'px';
    }
  }, [input]);

  // Enhanced auto-scroll logic with scroll position preservation
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const currentMessageCount = allMessages.length;
    const isNewMessage = currentMessageCount > previousMessageCountRef.current;
    previousMessageCountRef.current = currentMessageCount;

    // Auto-scroll conditions:
    // 1. New message added and user is not manually scrolling
    // 2. Currently loading (streaming response)
    // 3. User has never scrolled (initial state)
    const shouldAutoScroll = 
      (!isUserScrolling && isNewMessage) || 
      (isLoading && !isUserScrolling) ||
      (currentMessageCount === 1); // First message

    if (shouldAutoScroll) {
      // Use RAF to ensure DOM has updated before scrolling
      requestAnimationFrame(() => {
        scrollToBottom(false);
      });
    }
  }, [allMessages, isLoading, isUserScrolling, scrollToBottom]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

      return (
      <div className="min-h-screen bg-neutral-50 p-4">
        <div className="max-w-6xl mx-auto">
          <Card className="h-[calc(100vh-2rem)] flex flex-col shadow-xl border-0 bg-white">
            <CardHeader className="flex-shrink-0 border-b bg-white px-6 py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary-600 to-primary-700 rounded-xl flex items-center justify-center shadow-lg">
                    <MessageCircle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl font-semibold text-neutral-900">Evalia AI Assistant</h1>
                    <p className="text-sm text-neutral-500">Intelligent Document Analysis</p>
                  </div>
                </CardTitle>
                
                <div className="flex items-center gap-3">
                  {documentContext && (
                    <>
                      <div className="flex items-center gap-2 bg-success-50 border border-success-200 rounded-lg px-3 py-2">
                        <FileText className="w-4 h-4 text-success-600" />
                        <div className="text-sm">
                          <div className="font-medium text-success-900">{documentContext.fileName}</div>
                          <div className="text-success-600">{documentContext.pages} pages</div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={handleRemoveDocument} className="h-6 w-6 p-0 hover:bg-success-100">
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    </>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="border-neutral-300 hover:border-primary-500 hover:bg-primary-50 transition-all duration-200">
                        <Paperclip className="w-4 h-4 mr-2" />
                        {documentContext ? 'New Document' : 'Add Files'}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem onClick={handleWorkspaceUpload} className="flex items-center gap-2 cursor-pointer">
                        <Folder className="w-4 h-4" />
                        <span>Add from Workspace</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={handleDeviceUpload} className="flex items-center gap-2 cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>Upload from your device</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </CardHeader>
        
        <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
          {/* Upload Error */}
          {uploadError && (
            <div className="mx-6 mt-4 bg-error-50 border border-error-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-5 h-5 text-error-500 mt-0.5">
                  <svg fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="text-error-800 font-medium text-sm">Upload Failed</h4>
                  <p className="text-error-700 text-sm mt-1">{uploadError}</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setUploadError(null)} 
                    className="mt-3 border-error-300 text-error-700 hover:bg-error-100"
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Loading state */}
          {isUploading && (
            <div className="mx-6 mt-4 bg-primary-50 border border-primary-200 rounded-xl p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 border-2 border-primary-300 border-t-primary-600 rounded-full animate-spin"></div>
                <div>
                  <h4 className="text-primary-800 font-medium text-sm">Processing Document</h4>
                  <p className="text-primary-700 text-sm">Extracting text and preparing for analysis...</p>
                </div>
              </div>
            </div>
          )}
          
          {/* Messages Area - Enhanced for infinite scroll */}
          <div className="flex-1 relative bg-gradient-to-b from-neutral-50/50 to-white overflow-hidden">
            <div 
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="h-full overflow-y-auto scroll-smooth px-4 py-6 overscroll-behavior-contain"
              style={{
                scrollbarWidth: 'thin',
                scrollbarColor: '#cbd5e1 transparent'
              }}
            >
              <div className="space-y-6 max-w-4xl mx-auto min-h-full">
                {allMessages.length === 0 && !documentContext && (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center shadow-lg">
                      <Bot className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-neutral-900 mb-2">Welcome to Evalia AI</h3>
                    <p className="text-neutral-600 mb-6 max-w-md mx-auto">Start a conversation or upload a document for intelligent analysis and insights.</p>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button className="bg-primary-600 hover:bg-primary-700">
                          <Paperclip className="w-4 h-4 mr-2" />
                          Add Files
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="center" className="w-56">
                        <DropdownMenuItem onClick={handleWorkspaceUpload} className="flex items-center gap-2 cursor-pointer">
                          <Folder className="w-4 h-4" />
                          <span>Add from Workspace</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={handleDeviceUpload} className="flex items-center gap-2 cursor-pointer">
                          <Upload className="w-4 h-4" />
                          <span>Upload from your device</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )}
                
                {allMessages.length === 0 && documentContext && !isUploading && (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-success-500 to-success-600 rounded-2xl flex items-center justify-center shadow-lg">
                      <FileText className="w-8 h-8 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-neutral-900 mb-2">Document Ready</h3>
                    <p className="text-neutral-600 max-w-md mx-auto">Your document has been processed. Ask me anything about its contents!</p>
                  </div>
                )}
                
                {allMessages.map((message, index) => (
                  <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex gap-3 max-w-[80%] ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div className="flex-shrink-0">
                        {message.role === 'user' ? (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-md">
                            <User className="w-5 h-5 text-white" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center shadow-md">
                            <Bot className="w-5 h-5 text-white" />
                          </div>
                        )}
                      </div>
                      <div className={`space-y-2 ${message.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-neutral-500">
                            {message.role === 'user' ? 'You' : 'Evalia AI'}
                          </span>
                          <span className="text-xs text-neutral-400">
                            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className={`relative word-wrap break-words ${
                          message.role === 'user' 
                            ? 'bg-primary-600 text-white rounded-2xl rounded-br-md' 
                            : 'bg-white border border-neutral-200 text-neutral-900 rounded-2xl rounded-bl-md shadow-sm'
                        } px-4 py-3`}>
                          {message.parts?.map((part, i) => {
                            switch (part.type) {
                              case 'text':
                                return (
                                  <div key={`${message.id}-${i}`} className={`whitespace-pre-wrap leading-relaxed ${
                                    message.role === 'user' ? 'text-white' : 'text-neutral-900'
                                  }`}>
                                    {part.text}
                                  </div>
                                );
                              case 'tool-invocation':
                                return (
                                  <pre key={`${message.id}-${i}`} className="bg-neutral-100 border rounded-lg p-3 text-xs font-mono overflow-x-auto mt-2 whitespace-pre-wrap">
                                    {JSON.stringify(part.toolInvocation, null, 2)}
                                  </pre>
                                );
                              default:
                                return null;
                            }
                          })}
                        </div>
                        {message.role === 'assistant' && (
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCopyMessage(message.id, message.content)}
                              className="h-7 px-2 text-xs hover:bg-neutral-100 transition-colors"
                            >
                              {copiedMessageId === message.id ? (
                                <>
                                  <Check className="w-3 h-3 mr-1 text-success-600" />
                                  <span className="text-success-600">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 mr-1 text-neutral-500" />
                                  <span className="text-neutral-500">Copy</span>
                                </>
                              )}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                
                {(isLoading && !isUploading && !isProcessingFileUpload) && (
                  <div className="flex justify-start">
                    <div className="flex gap-3 max-w-[80%]">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center shadow-md">
                        <Bot className="w-5 h-5 text-white" />
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-neutral-500">Evalia AI</span>
                          <span className="text-xs text-neutral-400">typing...</span>
                        </div>
                        <div className="bg-white border border-neutral-200 rounded-2xl rounded-bl-md shadow-sm px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Invisible scroll anchor - positioned naturally at the end */}
                <div ref={messagesEndRef} className="h-1" />
              </div>
            </div>
            
            {/* Enhanced scroll to bottom button */}
            {showScrollToBottom && (
              <div className="absolute bottom-4 right-4 z-10">
                <Button
                  size="sm"
                  onClick={() => scrollToBottom(true)}
                  className="bg-primary-600 hover:bg-primary-700 text-white shadow-lg rounded-full p-3 transition-all duration-300 hover:scale-105"
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
          
          {/* Input Form */}
          <div className="border-t bg-white p-4 flex-shrink-0">
            <form onSubmit={handleSubmit} className="flex gap-3 max-w-4xl mx-auto">
              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  placeholder={
                    documentContext 
                      ? "Ask questions about the document... (⏎ to send, ⇧⏎ for new line)" 
                      : "Ask me anything, or upload a document for analysis... (⏎ to send, ⇧⏎ for new line)"
                  }
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  disabled={isLoading || isUploading}
                  className="resize-none min-h-[3rem] max-h-32 border-neutral-300 rounded-xl px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all duration-200"
                  rows={1}
                />
              </div>
              <div className="flex gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button 
                      type="button" 
                      variant="outline" 
                      disabled={isLoading || isUploading}
                      className="rounded-xl border-neutral-300 hover:border-primary-500 hover:bg-primary-50 transition-all duration-200"
                      size="icon"
                    >
                      <Paperclip className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuItem onClick={handleWorkspaceUpload} className="flex items-center gap-2 cursor-pointer">
                      <Folder className="w-4 h-4" />
                      <span>Add from Workspace</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleDeviceUpload} className="flex items-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      <span>Upload from your device</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button 
                  type="submit" 
                  disabled={isLoading || isUploading || !input.trim()} 
                  className="rounded-xl bg-primary-600 hover:bg-primary-700 disabled:bg-neutral-300 transition-all duration-200"
                  size="icon"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </form>
          </div>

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
      </div>
    );
} 