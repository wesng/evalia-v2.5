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
import { LoadingIndicator } from './components/LoadingIndicator';
import { ChatErrorDisplay } from './components/ChatErrorDisplay';
import { ChatEmptyState } from './components/ChatEmptyState';
import { FileAttachmentChip } from '@repo/design-system/components/ui/file-attachment-chip';
import { cn } from '@repo/design-system/lib/utils';
import type { Message } from './types/message-store.types';

// UNIFIED ARCHITECTURE IMPORTS (replacing legacy hooks)
import { UnifiedChatProvider } from './context/UnifiedChatProvider';
import { useUnifiedChatOperations as useChatOperations } from './hooks/use-unified-chat-operations';
// Citation components
import { MessageWithCitations } from './components/MessageWithCitations';
import { type CitationMetadata } from './components/CitationButton';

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
  
  // Simplified state access with new state model
  const { messages } = chatOperations.messageState;
  const { fileStatus, chatStatus, document, error } = chatOperations.unifiedState;
  const isLoading = fileStatus.type === 'uploading' || fileStatus.type === 'processing' || chatStatus.type === 'sending' || chatStatus.type === 'streaming';
  const isStreaming = chatStatus.type === 'streaming';

  const placeholderText = useMemo(() => {
    if (document) {
      return 'Ask a question about your document...';
    }
    if (messages.length === 0) {
      return 'Type your message or upload a document...';
    }
    return 'Ask a follow-up question...';
  }, [document, messages.length]);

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
      
      const result = await chatOperations.uploadDocument(file);
      
      if (result.success) {
        toast.success('File is processing in the background.');
      } else {
        toast.error('Document upload failed. Please try again.');
      }
    } catch (error) {
      console.error('[UnifiedChat] Document upload failed:', error);
      toast.error('An unexpected error occurred during upload.');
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

  const handleDeviceUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Handle workspace option (mock)
  const handleWorkspaceSelect = useCallback(() => {
    toast.info('Workspace integration coming soon');
  }, []);

  // Handle document removal
  const handleRemoveDocument = useCallback(() => {
    chatOperations.removeDocument();
    toast.success('Document removed');
  }, [chatOperations]);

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

    const hasNewMessages = messages.length > (previousMessageCountRef.current || 0);

    if (hasNewMessages && !isUserScrolling) {
      scrollToBottom();
    }
    
    previousMessageCountRef.current = messages.length;
  }, [messages.length, isUserScrolling, scrollToBottom]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  return (
    <div className="flex h-full max-h-screen flex-col">
      {/* Main chat display */}
      <Card className="flex h-[calc(100vh-4rem)] w-full flex-col">
        {/* Chat messages area */}
        <CardContent 
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-4 lg:p-6"
        >
          {messages.length === 0 && !isLoading ? (
            <ChatEmptyState 
              onPromptSelect={handlePromptSelect}
            />
          ) : (
            <div className="space-y-6">
              {messages.map((message: Message, index: number) => (
                <div
                  key={message.id || `msg-${index}`}
                  className={cn(
                    'flex items-start gap-3',
                    message.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  {message.role === 'assistant' && (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Bot size={20} />
                    </div>
                  )}
                  <div
                    className={cn(
                      'max-w-[80%] rounded-xl px-4 py-2',
                      message.role === 'user'
                        ? 'bg-foreground text-background'
                        : 'bg-muted'
                    )}
                  >
                    <MessageWithCitations
                      data={message}
                      isStreaming={isStreaming && index === messages.length - 1}
                      onCitationClick={(citation: CitationMetadata) => {
                        console.log('Citation clicked:', citation);
                        // TODO: Implement document highlighting when PDF viewer is available
                      }}
                    />
                  </div>
                  {message.role === 'user' && (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <User size={20} />
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 opacity-50 hover:opacity-100"
                    onClick={() => handleCopyMessage(message.id, message.content)}
                  >
                    {copiedMessageId === message.id ? <Check size={16} /> : <Copy size={16} />}
                  </Button>
                </div>
              ))}
               <div ref={messagesEndRef} />
            </div>
          )}
          
          {/* Loading and Error states at the bottom of messages */}
          {isLoading && fileStatus.type === 'uploading' && (
            <LoadingIndicator 
              type={fileStatus.type}
              message={fileStatus.message || ''}
              progress={fileStatus.progress}
            />
          )}

          {error && !isLoading && (
            <ChatErrorDisplay 
              error={error}
              onDismiss={chatOperations.clearAllErrors}
            />
          )}
        </CardContent>

        {/* Scroll to bottom button */}
        {showScrollToBottom && (
          <Button 
            onClick={() => scrollToBottom(true)}
            className="absolute bottom-24 right-6 z-10 rounded-full"
            variant="outline"
            size="icon"
          >
            <ChevronDown />
          </Button>
        )}

        {/* Chat input area */}
        <div className="border-t bg-background p-4">
          <div className="relative mx-auto max-w-4xl">
            {/* ATTACHMENT CHIP GOES HERE */}
            {document && (
              <div className="mb-2">
                <FileAttachmentChip
                  fileName={document.fileName}
                  status={fileStatus.type === 'idle' ? 'default' : fileStatus.type}
                  progress={fileStatus.progress}
                  onRemove={handleRemoveDocument}
                />
              </div>
            )}
            <form onSubmit={handleSubmit} className="relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholderText}
                className="min-h-[48px] w-full resize-none rounded-md border-border bg-input px-12 py-3 pr-20 shadow-sm"
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="group">
                      <Paperclip className="h-5 w-5 text-muted-foreground group-hover:text-primary" />
                      <span className="sr-only">Attach File</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleDeviceUpload}>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload from Device
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleWorkspaceSelect}>
                      <Folder className="mr-2 h-4 w-4" />
                      Add from Workspace
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
                <Button 
                  type="submit" 
                  size="icon" 
                  className="rounded-full" 
                  disabled={isLoading || !input.trim()}
                  aria-label="Send message"
                >
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            </form>
            <div className="mt-2 flex items-center justify-between">
              {/* Helper text for attachments */}
              <p className="text-xs text-muted-foreground">
                {document 
                  ? "You can remove attachments before sending."
                  : "You can attach a PDF or Word document to start your analysis."
                }
              </p>
              {/* Prompt Library Button */}
              <SimplePromptLibrary onPromptSelect={handlePromptSelect} />
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              className="hidden"
              accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
            />
          </div>
        </div>
      </Card>
    </div>
  );
}

/**
 * Main page component - wraps the chat content in the required providers.
 */
export default function ChatPage() {
  return (
    <UnifiedChatProvider>
      <ChatPageContent />
    </UnifiedChatProvider>
  );
}