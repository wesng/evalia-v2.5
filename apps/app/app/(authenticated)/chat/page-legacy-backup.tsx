// @ts-nocheck
/* eslint-disable */

'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/design-system/components/ui/card';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { MessageCircle, Send, User, Bot, FileText, Paperclip, X, Copy, Check, ChevronDown, Folder, Upload } from 'lucide-react';
import { SimplePromptLibrary } from '../components/prompt-library/simple-prompt-library';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';

// Custom hooks
import { useCustomChat, Message } from './hooks/use-custom-chat';
import { usePersistentInput } from './hooks/use-persistent-input';
import { useDocumentProcessor } from './hooks/use-document-processor';
import { useMessageIntegration } from './hooks/use-message-integration';

export default function ChatPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  
  // Enhanced scroll state management
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const lastScrollTopRef = useRef(0);
  const isScrollingProgrammaticallyRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousMessageCountRef = useRef(0);

  // Initialize custom hooks
  const persistentInput = usePersistentInput();
  const documentProcessor = useDocumentProcessor();
  const messageIntegration = useMessageIntegration();

  // Memoize chat body to prevent unnecessary re-renders
  const chatBody = useMemo(() => {
    if (!documentProcessor.documentContext) return undefined;
    return {
      documentId: documentProcessor.documentContext.documentId,
      documentUrl: documentProcessor.documentContext.documentUrl,
      documentContext: {
        fileName: documentProcessor.documentContext.fileName,
        pages: documentProcessor.documentContext.pages,
        characters: documentProcessor.documentContext.characters
      }
    };
  }, [documentProcessor.documentContext]);

  // Initialize custom chat hook
  const chat = useCustomChat({
    api: '/api/chat',
    body: chatBody,
  });

  // Unified messages array - only show chat messages after integration
  const allMessages = useMemo(() => {
    // Only show document messages if they haven't been integrated yet
    if (documentProcessor.documentMessages.length > 0 && 
        !documentProcessor.isProcessing && 
        !documentProcessor.isUploading) {
      // During integration transition, prioritize chat messages to avoid duplicates
      return chat.messages;
    }
    
    // Show document messages during processing, chat messages otherwise
    return documentProcessor.isProcessing || documentProcessor.isUploading 
      ? [...chat.messages, ...documentProcessor.documentMessages]
      : chat.messages;
  }, [chat.messages, documentProcessor.documentMessages, documentProcessor.isProcessing, documentProcessor.isUploading]);

  // Integrate document messages when processing completes
  useEffect(() => {
    if (!documentProcessor.isProcessing && 
        !documentProcessor.isUploading && 
        documentProcessor.documentMessages.length > 0) {
      
      // Integrate messages safely
      messageIntegration.integrateMessages(
        chat.messages,
        documentProcessor.documentMessages,
        chat.setMessages
      );
      
      // Clear document messages after integration
      messageIntegration.clearDocumentMessages(documentProcessor.clearMessages);
    }
  }, [
    documentProcessor.isProcessing,
    documentProcessor.isUploading,
    documentProcessor.documentMessages,
    documentProcessor.clearMessages,
    chat.messages,
    chat.setMessages,
    messageIntegration
  ]);

  // Handle input changes through persistent input manager
  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    persistentInput.handleChange(event.target.value);
  }, [persistentInput]);

  // Handle form submission
  const handleSubmit = useCallback(async (event?: React.FormEvent) => {
    if (event) {
      event.preventDefault();
    }

    // Block submission only during processing, not during upload
    if (documentProcessor.isProcessing) {
      console.log('[ChatPage] Blocked submit during document processing');
      return;
    }

    // Allow submission during upload - upload happens in background
    if (chat.isLoading) {
      console.log('[ChatPage] Blocked submit during chat loading');
      return;
    }

    const currentInput = persistentInput.getValue();
    if (!currentInput.trim()) {
      console.log('[ChatPage] Blocked submit with empty input');
      return;
    }

    console.log('[ChatPage] Processing submission:', {
      currentInput: currentInput.slice(0, 100) + '...',
      persistentInputValue: persistentInput.value.slice(0, 100) + '...',
      chatInputValue: chat.input.slice(0, 100) + '...',
      isLocked: persistentInput.isLocked,
      hasQueuedChanges: persistentInput.hasQueuedChanges
    });

    // CRITICAL FIX: Clear input BEFORE submission for immediate UI feedback
    persistentInput.clear('before submission for immediate UX');

    // CRITICAL FIX: Pass current input directly to avoid stale closure issues
    // This ensures the exact text the user typed gets sent, not stale state
    await chat.handleSubmit(undefined, currentInput.trim());
    
    // Input already cleared above
  }, [chat, persistentInput, documentProcessor.isProcessing]);

  // Handle prompt library selection
  const handlePromptSelect = useCallback((promptContent: string) => {
    if (!promptContent || typeof promptContent !== 'string' || !promptContent.trim()) {
      console.error('Invalid prompt content received:', promptContent);
      toast.error('Invalid prompt content received');
      return;
    }

    const currentInput = persistentInput.getValue();
    const newInput = currentInput.trim() 
      ? `${currentInput.trim()} ${promptContent}` 
      : promptContent;
    
    try {
      // Update persistent input
      persistentInput.handleChange(newInput);
      
      // Focus textarea and set cursor position
      if (textareaRef.current) {
        textareaRef.current.focus();
        setTimeout(() => {
          if (textareaRef.current && newInput) {
            textareaRef.current.setSelectionRange(newInput.length, newInput.length);
          }
        }, 0);
      }
    } catch (error) {
      console.error('Error handling prompt selection:', error);
      toast.error('Failed to add prompt to message');
    }
  }, [persistentInput]);

  // Handle file upload
  const handleFileUpload = useCallback(async (file: File) => {
    // Document upload should NOT lock input - it's a background operation
    // Users should be able to continue typing while upload happens
    
    try {
      // CRITICAL FIX: Upload document WITHOUT automatic query submission
      // This prevents the ~10 second premature submission bug
      await documentProcessor.processDocument(file, undefined, allMessages);
      
      // Input is preserved and never automatically cleared
      // User retains full control over when to submit their prompt
      
    } catch (error) {
      console.error('[ChatPage] Document upload failed:', error);
      toast.error('Document upload failed');
    }
    // No finally block needed - no locking to clean up
  }, [documentProcessor, allMessages]);

  // Handle file selection
  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    handleFileUpload(file);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [handleFileUpload]);

  // Handle document removal
  const handleRemoveDocument = useCallback(() => {
    documentProcessor.removeDocument();
  }, [documentProcessor]);

  // Handle workspace upload (mock)
  const handleWorkspaceUpload = useCallback(() => {
    toast.info("Coming Soon", {
      description: "Workspace document integration is currently in development.",
      duration: 4000,
    });
  }, []);

  // Handle device upload
  const handleDeviceUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Handle combined upload + query submission (explicit user action)
  const handleUploadAndQuery = useCallback(async (file: File) => {
    const currentInput = persistentInput.getValue();
    if (!currentInput?.trim()) {
      // Just upload if no query
      handleFileUpload(file);
      return;
    }

    // Only lock during query processing, not during upload
    try {
      // Process document WITH the current input as query
      // This will lock internally only when processing the query
      await documentProcessor.processDocument(file, currentInput.trim(), allMessages);
      
      // Clear input since it was submitted with the document
      persistentInput.clear('query submitted with document');
      
      toast.success('Document uploaded and question submitted');
    } catch (error) {
      console.error('[ChatPage] Upload and query failed:', error);
      toast.error('Failed to upload document and submit question');
    }
  }, [persistentInput, documentProcessor, allMessages, handleFileUpload]);

  // Handle message copying
  const handleCopyMessage = useCallback(async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
  }, []);

  // Handle keyboard events
  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      
      // Block submission during loading but allow typing
      if (chat.isLoading || documentProcessor.isProcessing) {
        console.log('[ChatPage] Blocked Enter key submission - system is processing');
        return;
      }
      
      handleSubmit();
    }
  }, [handleSubmit, chat.isLoading, documentProcessor.isProcessing]);

  // Enhanced scroll management system
  const scrollToBottom = useCallback((force: boolean = false) => {
    const container = scrollContainerRef.current;
    if (!container) return;

    isScrollingProgrammaticallyRef.current = true;
    
    if (force) {
      container.scrollTop = container.scrollHeight;
      setIsUserScrolling(false);
      setShowScrollToBottom(false);
    } else {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }

    setTimeout(() => {
      isScrollingProgrammaticallyRef.current = false;
    }, 300);
  }, []);

  const checkScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const { scrollTop, scrollHeight, clientHeight } = container;
    const scrollBottom = scrollHeight - scrollTop - clientHeight;
    const isNearBottom = scrollBottom <= 50;
    const hasScrolled = scrollTop > 100;

    if (isScrollingProgrammaticallyRef.current) return;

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
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(checkScrollPosition, 16);
  }, [checkScrollPosition]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = '2.5rem';
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = Math.min(scrollHeight, 128) + 'px';
    }
  }, [persistentInput.value]);

  // Auto-scroll logic
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const currentMessageCount = allMessages.length;
    const isNewMessage = currentMessageCount > previousMessageCountRef.current;
    previousMessageCountRef.current = currentMessageCount;

    const shouldAutoScroll = 
      (!isUserScrolling && isNewMessage) || 
      (chat.isLoading && !isUserScrolling) ||
      (currentMessageCount === 1);

    if (shouldAutoScroll) {
      requestAnimationFrame(() => {
        scrollToBottom(false);
      });
    }
  }, [allMessages, chat.isLoading, isUserScrolling, scrollToBottom]);

  // Cleanup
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
                {documentProcessor.documentContext && (
                  <div className="flex items-center gap-2 bg-success-50 border border-success-200 rounded-lg px-3 py-2">
                    <FileText className="w-4 h-4 text-success-600" />
                    <div className="text-sm">
                      <div className="font-medium text-success-900">{documentProcessor.documentContext.fileName}</div>
                      <div className="text-success-600">{documentProcessor.documentContext.pages} pages</div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={handleRemoveDocument} className="h-6 w-6 p-0 hover:bg-success-100">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
            <div className="flex-1 relative">
              <div 
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="absolute inset-0 overflow-y-auto"
              >
                <div className="p-6 space-y-6">
                  {documentProcessor.isUploading && (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 mx-auto mb-4 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
                      <p className="text-neutral-600">Uploading document...</p>
                    </div>
                  )}

                  {allMessages.length === 0 && !documentProcessor.isUploading && (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center shadow-lg">
                        <MessageCircle className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="text-lg font-semibold text-neutral-900 mb-2">Welcome to Evalia AI</h3>
                      <p className="text-neutral-600 max-w-md mx-auto">
                        {documentProcessor.documentContext 
                          ? "Your document has been uploaded successfully. Ask me anything about it!"
                          : "Upload a document or start a conversation to begin analyzing your content with AI."
                        }
                      </p>
                    </div>
                  )}

                  {allMessages.map((message) => (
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
                            {message.parts?.map((part, i) => (
                              <div key={`${message.id}-${i}`} className={`whitespace-pre-wrap leading-relaxed ${
                                message.role === 'user' ? 'text-white' : 'text-neutral-900'
                              }`}>
                                {part.text}
                              </div>
                            ))}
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
                  
                  {(chat.isLoading || documentProcessor.isProcessing) && (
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
                  
                  <div ref={messagesEndRef} className="h-1" />
                </div>
              </div>
              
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
                    value={persistentInput.value}
                    placeholder={
                      documentProcessor.documentContext 
                        ? "Ask questions about the document... (⏎ to send, ⇧⏎ for new line)" 
                        : "Ask me anything, or upload a document for analysis... (⏎ to send, ⇧⏎ for new line)"
                    }
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    disabled={documentProcessor.isProcessing}
                    className="resize-none min-h-[3rem] max-h-32 border-neutral-300 rounded-xl px-4 py-3 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all duration-200"
                    rows={1}
                  />
                  {/* Processing indicator - only shows during query processing */}
                  {(persistentInput.isLocked || documentProcessor.isProcessing) && (
                    <div className="absolute bottom-2 right-2 text-xs text-neutral-500 bg-neutral-100 px-2 py-1 rounded">
                      Processing query...
                    </div>
                  )}
                  {/* Upload Status Indicator - non-blocking background operation */}
                  {documentProcessor.isUploading && (
                    <div className="absolute bottom-2 left-2 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded flex items-center gap-1">
                      <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin" />
                      Uploading in background...
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <SimplePromptLibrary
                    onPromptSelect={handlePromptSelect}
                    disabled={chat.isLoading}
                    className="rounded-xl border-neutral-300 hover:border-primary-500 hover:bg-primary-50 transition-all duration-200"
                  />
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        type="button" 
                        variant="outline" 
                        disabled={chat.isLoading || documentProcessor.isUploading}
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
                    disabled={chat.isLoading || documentProcessor.isProcessing || !persistentInput.value.trim()} 
                    className="rounded-xl bg-primary-600 hover:bg-primary-700 disabled:bg-neutral-300 transition-all duration-200"
                    size="icon"
                  >
                    {(chat.isLoading || documentProcessor.isProcessing) ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </form>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
          </CardContent>

          {(chat.error || documentProcessor.uploadError) && (
            <div className="mx-6 mb-4 bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600 text-sm">
                Error: {chat.error?.message || documentProcessor.uploadError}
              </p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
} 