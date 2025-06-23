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

// UNIFIED ARCHITECTURE IMPORTS (replacing legacy hooks)
import { MessageStoreProvider } from './context/MessageStoreContext';
import { DocumentContextProvider } from './context/DocumentContext';
import { useChatOperations } from './hooks/use-chat-operations';
import { useMessageStore } from './hooks/use-message-store';
import { useDocumentContext } from './hooks/use-document-context';

// Component using unified architecture (inner component)
function ChatPageContent() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  
  // Enhanced scroll state management
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const lastScrollTopRef = useRef(0);
  const isScrollingProgrammaticallyRef = useRef(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const previousMessageCountRef = useRef(0);

  // UNIFIED ARCHITECTURE - Single source of truth
  const chatOperations = useChatOperations();

  // Simplified state access (no complex allMessages logic needed)
  const messages = chatOperations.messageState.messages;
  const isLoading = chatOperations.isBusy;
  const operationStatus = chatOperations.operationStatus;
  const currentError = chatOperations.currentError;

  // Handle input changes
  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
  }, []);

  // Handle form submission - SIMPLIFIED with unified operations
  const handleSubmit = useCallback(async (event?: React.FormEvent) => {
    if (event) {
      event.preventDefault();
    }

    if (isLoading) {
      console.log('[UnifiedChat] Blocked submit during loading');
      return;
    }

    const currentInput = input.trim();
    if (!currentInput) {
      console.log('[UnifiedChat] Blocked submit with empty input');
      return;
    }

    console.log('[UnifiedChat] Sending message:', currentInput.slice(0, 100) + '...');

    // Clear input immediately for better UX
    setInput('');

    // UNIFIED: Single operation call replaces complex legacy coordination
    const result = await chatOperations.sendMessage(currentInput);
    
    if (!result.success) {
      console.error('[UnifiedChat] Send failed:', result);
      // Restore input on failure
      setInput(currentInput);
    }
  }, [isLoading, input, chatOperations]);

  // Handle prompt library selection
  const handlePromptSelect = useCallback((promptContent: string) => {
    if (!promptContent || typeof promptContent !== 'string' || !promptContent.trim()) {
      console.error('Invalid prompt content received:', promptContent);
      toast.error('Invalid prompt content received');
      return;
    }

    const newInput = input.trim() 
      ? `${input.trim()} ${promptContent}` 
      : promptContent;
    
    try {
      setInput(newInput);
      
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
  }, [input]);

  // Handle file upload - SIMPLIFIED with unified operations
  const handleFileUpload = useCallback(async (file: File) => {
    try {
      console.log('[UnifiedChat] Starting document upload:', file.name);
      
      // UNIFIED: Single operation call replaces complex document processor logic
      const result = await chatOperations.uploadDocument(file);
      
      if (result.success) {
        toast.success('Document uploaded successfully');
      } else {
        toast.error('Document upload failed');
      }
    } catch (error) {
      console.error('[UnifiedChat] Document upload failed:', error);
      toast.error('Document upload failed');
    }
  }, [chatOperations]);

  // Handle file selection
  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    // Reset input
    event.target.value = '';
  }, [handleFileUpload]);

  // Handle workspace option (mock)
  const handleWorkspaceSelect = useCallback(() => {
    toast.info('Workspace integration coming soon');
  }, []);

  // Handle document removal
  const handleRemoveDocument = useCallback(() => {
    // TODO: Add removeDocument to chatOperations
    toast.success('Document removed');
  }, []);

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
      
      if (isLoading) {
        console.log('[UnifiedChat] Blocked Enter key submission - system is processing');
        return;
      }
      
      handleSubmit();
    }
  }, [handleSubmit, isLoading]);

  // Enhanced scroll management system (keeping this complex but working logic)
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
  }, [input]);

  // Auto-scroll logic - SIMPLIFIED with unified state
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const currentMessageCount = messages.length;
    const isNewMessage = currentMessageCount > previousMessageCountRef.current;
    previousMessageCountRef.current = currentMessageCount;

    const shouldAutoScroll = 
      (!isUserScrolling && isNewMessage) || 
      (isLoading && !isUserScrolling) ||
      (currentMessageCount === 1);

    if (shouldAutoScroll) {
      requestAnimationFrame(() => {
        scrollToBottom(false);
      });
    }
  }, [messages, isLoading, isUserScrolling, scrollToBottom]);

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
                  <h1 className="text-xl font-semibold text-neutral-900">Evalia AI Assistant (Unified)</h1>
                  <p className="text-sm text-neutral-500">Intelligent Document Analysis - New Architecture</p>
                </div>
              </CardTitle>
              
              <div className="flex items-center gap-3">
                {chatOperations.documentState.currentDocument && (
                  <div className="flex items-center gap-2 bg-success-50 border border-success-200 rounded-lg px-3 py-2">
                    <FileText className="w-4 h-4 text-success-600" />
                    <div className="text-sm">
                      <div className="font-medium text-success-900">{chatOperations.documentState.currentDocument.fileName}</div>
                      <div className="text-success-600">{chatOperations.documentState.currentDocument.pages} pages</div>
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
                  {chatOperations.documentState.isUploading && (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 mx-auto mb-4 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
                      <p className="text-neutral-600">Uploading document...</p>
                      {chatOperations.documentState.uploadProgress > 0 && (
                        <p className="text-sm text-neutral-500 mt-2">{chatOperations.documentState.uploadProgress}% complete</p>
                      )}
                    </div>
                  )}

                  {messages.length === 0 && !chatOperations.documentState.isUploading && (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center shadow-lg">
                        <MessageCircle className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="text-lg font-semibold text-neutral-900 mb-2">Welcome to Evalia AI (Unified)</h3>
                      <p className="text-neutral-600 max-w-md mx-auto">
                        {chatOperations.documentState.currentDocument 
                          ? "Your document has been uploaded successfully. Ask me anything about it!"
                          : "Upload a document or start a conversation to begin analyzing your content with AI."
                        }
                      </p>
                    </div>
                  )}

                  {messages.map((message) => (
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
                            )) || (
                              <div className={`whitespace-pre-wrap leading-relaxed ${
                                message.role === 'user' ? 'text-white' : 'text-neutral-900'
                              }`}>
                                {message.content}
                              </div>
                            )}
                            
                            {message.role === 'assistant' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleCopyMessage(message.id, message.content)}
                                className="absolute top-2 right-2 h-6 w-6 p-0 hover:bg-neutral-100"
                              >
                                {copiedMessageId === message.id ? (
                                  <Check className="w-3 h-3 text-success-600" />
                                ) : (
                                  <Copy className="w-3 h-3 text-neutral-400" />
                                )}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="flex gap-3 max-w-[80%]">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center shadow-md">
                          <Bot className="w-5 h-5 text-white" />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-neutral-500">Evalia AI</span>
                            <span className="text-xs text-neutral-400">{operationStatus.message || 'typing...'}</span>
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
                <Button
                  onClick={() => scrollToBottom(true)}
                  className="absolute bottom-4 right-4 rounded-full w-12 h-12 shadow-lg"
                  size="sm"
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Error Display */}
            {currentError && (
              <div className="px-6 py-2 bg-red-50 border-t border-red-200">
                <p className="text-sm text-red-600">
                  Error: {currentError.message || 'Something went wrong'}
                </p>
              </div>
            )}

            {/* Input Area */}
            <div className="flex-shrink-0 border-t bg-neutral-50 p-6">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex gap-3">
                  <div className="flex-1 relative">
                    <Textarea
                      ref={textareaRef}
                      value={input}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder={chatOperations.documentState.currentDocument ? "Ask me about the document..." : "Type your message or upload a document..."}
                      className="min-h-[2.5rem] max-h-32 resize-none pr-24 bg-white"
                      disabled={isLoading}
                    />
                    
                    <div className="absolute right-2 top-2 flex items-center gap-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <Paperclip className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                            <Upload className="w-4 h-4 mr-2" />
                            Upload Document
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={handleWorkspaceSelect}>
                            <Folder className="w-4 h-4 mr-2" />
                            Add from Workspace
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      
                      <Button 
                        type="submit" 
                        size="sm" 
                        className="h-8 w-8 p-0"
                        disabled={isLoading || !input.trim()}
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <SimplePromptLibrary onPromptSelect={handlePromptSelect} />
              </form>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Main component with providers (outer wrapper)
export default function ChatPage() {
  return (
    <MessageStoreProvider>
      <DocumentContextProvider>
        <ChatPageContent />
      </DocumentContextProvider>
    </MessageStoreProvider>
  );
} 