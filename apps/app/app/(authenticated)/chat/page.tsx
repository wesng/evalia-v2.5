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
import { cn } from '@repo/design-system/lib/utils';

// UNIFIED ARCHITECTURE IMPORTS (replacing legacy hooks)
import { UnifiedChatProvider } from './context/UnifiedChatProvider';
import { useUnifiedChatOperations as useChatOperations } from './hooks/use-unified-chat-operations';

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

  const placeholderText = useMemo(() => {
    if (chatOperations.documentState.currentDocument) {
      return 'Ask a question about your document...';
    }
    if (messages.length === 0) {
      return 'Type your message or upload a document...';
    }
    return 'Ask a follow-up question...';
  }, [chatOperations.documentState.currentDocument, messages.length]);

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

  const handleDeviceUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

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

    const hasNewMessages = messages.length > (previousMessageCountRef.current || 0);

    if (hasNewMessages && !isUserScrolling) {
      scrollToBottom();
    }
    
    previousMessageCountRef.current = messages.length;
  }, [messages.length, isUserScrolling, scrollToBottom]);

  // Cleanup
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
      <div 
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-4"
      >
        <div className="mx-auto max-w-4xl space-y-6">
          {messages.length === 0 && !isLoading ? (
            <ChatEmptyState onPromptSelect={handlePromptSelect} />
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`flex gap-3 max-w-[80%] ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className="flex-shrink-0">
                    {m.role === 'user' ? (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-md">
                        <User className="w-5 h-5 text-white" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center shadow-md">
                        <Bot className="w-5 h-5 text-white" />
                      </div>
                    )}
                  </div>
                  <div className={`space-y-2 ${m.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-neutral-500">
                        {m.role === 'user' ? 'You' : 'Evalia AI'}
                      </span>
                      <span className="text-xs text-neutral-400">
                        {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className={cn(
                      'whitespace-pre-wrap rounded-lg px-4 py-3',
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    )}>
                      {m.content}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <div ref={messagesEndRef} />
      </div>

      {/* Scroll to bottom button */}
      {showScrollToBottom && (
        <Button
          onClick={() => scrollToBottom(true)}
          className="absolute bottom-20 right-6 z-40 h-12 w-12 rounded-full shadow-lg"
          size="sm"
        >
          <ChevronDown className="w-4 h-4" />
        </Button>
      )}

      {/* Input area */}
      <div className="border-t bg-background p-4">
        <div className="relative mx-auto max-w-4xl">
          <form onSubmit={handleSubmit}>
            <div className="relative">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholderText}
                className="min-h-[40px] w-full resize-none rounded-md border-border bg-input px-4 py-2 pr-20 shadow-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="group">
                      <Paperclip className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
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
                <Button
                  type="submit"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  disabled={isLoading || !input.trim()}
                >
                  <Send className="h-4 w-4" />
                  <span className="sr-only">Send</span>
                </Button>
              </div>
            </div>
          </form>
          <div className="mt-2">
            <SimplePromptLibrary 
              onPromptSelect={handlePromptSelect} 
              size="sm"
              variant="outline"
              className="w-full justify-start"
            />
          </div>
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        className="hidden"
        accept=".pdf,.docx,.txt"
      />

      {/* Global Status Indicators */}
      {isLoading && operationStatus.type !== 'idle' && (
        <LoadingIndicator 
          type={operationStatus.type} 
          message={operationStatus.message} 
          progress={operationStatus.progress} 
        />
      )}
      {currentError && <ChatErrorDisplay error={currentError} onDismiss={chatOperations.clearAllErrors} />}
    </div>
  );
}

export default function ChatPage() {
  return (
    <UnifiedChatProvider>
      <ChatPageContent />
    </UnifiedChatProvider>
  );
} 