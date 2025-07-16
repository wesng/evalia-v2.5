'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Card, CardContent } from '@repo/design-system/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { FileAttachmentChip } from '@repo/design-system/components/ui/file-attachment-chip';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { cn } from '@repo/design-system/lib/utils';
import {
  Bot,
  Check,
  ChevronDown,
  Copy,
  Folder,
  Paperclip,
  Send,
  Upload,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { SimplePromptLibrary } from '../components/prompt-library/simple-prompt-library';
import { ChatEmptyState } from './components/ChatEmptyState';
import { ChatErrorDisplay } from './components/ChatErrorDisplay';
import { LoadingIndicator } from './components/LoadingIndicator';
import type { Message } from './types/message-store.types';

import type { CitationMetadata } from './components/CitationButton';
// Citation components
import { MessageWithCitations } from './components/MessageWithCitations';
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

  // Simplified state access with new state model
  const { messages } = chatOperations.messageState;
  const { fileStatus, chatStatus, document, error } =
    chatOperations.unifiedState;
  const isLoading =
    fileStatus.type === 'uploading' ||
    fileStatus.type === 'processing' ||
    chatStatus.type === 'sending' ||
    chatStatus.type === 'streaming';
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
  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(event.target.value);
    },
    []
  );

  // Handle form submission - SIMPLIFIED with unified operations
  const handleSubmit = useCallback(
    async (event?: React.FormEvent) => {
      if (event) {
        event.preventDefault();
      }

      if (isLoading) {
        return;
      }

      const currentInput = input.trim();
      if (!currentInput) {
        return;
      }

      // Clear input immediately for better UX
      setInput('');

      // UNIFIED: Single operation call replaces complex legacy coordination
      const result = await chatOperations.sendMessage(currentInput);

      if (!result.success) {
        // Restore input on failure
        setInput(currentInput);
      }
    },
    [isLoading, input, chatOperations]
  );

  // Handle prompt library selection
  const handlePromptSelect = useCallback(
    (promptContent: string) => {
      if (
        !promptContent ||
        typeof promptContent !== 'string' ||
        !promptContent.trim()
      ) {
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
              textareaRef.current.setSelectionRange(
                newInput.length,
                newInput.length
              );
            }
          }, 0);
        }
      } catch (_error) {
        toast.error('Failed to add prompt to message');
      }
    },
    [input]
  );

  // Handle file upload - SIMPLIFIED with unified operations
  const handleFileUpload = useCallback(
    async (file: File) => {
      try {
        const result = await chatOperations.uploadDocument(file);

        if (result.success) {
          toast.success('File is processing in the background.');
        } else {
          toast.error('Document upload failed. Please try again.');
        }
      } catch (_error) {
        toast.error('An unexpected error occurred during upload.');
      }
    },
    [chatOperations]
  );

  // Handle file selection
  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        handleFileUpload(file);
      }
      // Reset input
      event.target.value = '';
    },
    [handleFileUpload]
  );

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
  const handleCopyMessage = useCallback(
    async (messageId: string, content: string) => {
      try {
        await navigator.clipboard.writeText(content);
        setCopiedMessageId(messageId);
        setTimeout(() => setCopiedMessageId(null), 2000);
      } catch (_error) {}
    },
    []
  );

  // Handle keyboard events
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();

        if (isLoading) {
          return;
        }

        handleSubmit();
      }
    },
    [handleSubmit, isLoading]
  );

  // Enhanced scroll management system (keeping this complex but working logic)
  const scrollToBottom = useCallback((force = false) => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    isScrollingProgrammaticallyRef.current = true;

    if (force) {
      container.scrollTop = container.scrollHeight;
      setIsUserScrolling(false);
      setShowScrollToBottom(false);
    } else {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    }

    setTimeout(() => {
      isScrollingProgrammaticallyRef.current = false;
    }, 300);
  }, []);

  const checkScrollPosition = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const { scrollTop, scrollHeight, clientHeight } = container;
    const scrollBottom = scrollHeight - scrollTop - clientHeight;
    const isNearBottom = scrollBottom <= 50;
    const hasScrolled = scrollTop > 100;

    if (isScrollingProgrammaticallyRef.current) {
      return;
    }

    if (isNearBottom) {
      setIsUserScrolling(false);
      setShowScrollToBottom(false);
    } else {
      if (
        !isUserScrolling &&
        Math.abs(scrollTop - lastScrollTopRef.current) > 10
      ) {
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
      textarea.style.height = `${Math.min(scrollHeight, 128)}px`;
    }
  }, [input]);

  // Auto-scroll logic - SIMPLIFIED with unified state
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const hasNewMessages =
      messages.length > (previousMessageCountRef.current || 0);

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
            <ChatEmptyState onPromptSelect={handlePromptSelect} />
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
                      onCitationClick={(_citation: CitationMetadata) => {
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
                    onClick={() =>
                      message.id && handleCopyMessage(message.id, message.content)
                    }
                  >
                    {message.id && copiedMessageId === message.id ? (
                      <Check size={16} />
                    ) : (
                      <Copy size={16} />
                    )}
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
            className="absolute right-6 bottom-24 z-10 rounded-full"
            variant="outline"
            size="icon"
          >
            <ChevronDown />
          </Button>
        )}

        {/* Chat input area */}
        <div className="border-t bg-background p-3 lg:p-4">
          <div className="relative mx-auto max-w-4xl">
            {/* ATTACHMENT CHIP GOES HERE */}
            {document && (
              <div className="mb-2">
                <FileAttachmentChip
                  fileName={document.fileName}
                  status={
                    fileStatus.type === 'idle' ? 'default' : fileStatus.type
                  }
                  progress={fileStatus.progress}
                  onRemove={handleRemoveDocument}
                />
              </div>
            )}
            <form onSubmit={handleSubmit} className="relative">
              <Textarea
                ref={textareaRef}
                variant="compact"
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholderText}
                className="w-full resize-none pl-12 pr-20"
              />
              <div className="-translate-y-1/2 absolute top-1/2 left-3">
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
              <div className="-translate-y-1/2 absolute top-1/2 right-3 flex items-center">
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
              <p className="text-muted-foreground text-xs">
                {document
                  ? 'You can remove attachments before sending.'
                  : 'You can attach a PDF or Word document to start your analysis.'}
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
