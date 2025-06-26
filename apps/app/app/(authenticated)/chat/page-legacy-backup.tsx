// @ts-nocheck
/* eslint-disable */

'use client';

import { Button } from '@repo/design-system/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/design-system/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import {
  Bot,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Folder,
  MessageCircle,
  Paperclip,
  Send,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { SimplePromptLibrary } from '../components/prompt-library/simple-prompt-library';

// Custom hooks
import { useCustomChat } from './hooks/use-custom-chat';
import { useDocumentProcessor } from './hooks/use-document-processor';
import { useMessageIntegration } from './hooks/use-message-integration';
import { usePersistentInput } from './hooks/use-persistent-input';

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
    if (!documentProcessor.documentContext) {
      return undefined;
    }
    return {
      documentId: documentProcessor.documentContext.documentId,
      documentUrl: documentProcessor.documentContext.documentUrl,
      documentContext: {
        fileName: documentProcessor.documentContext.fileName,
        pages: documentProcessor.documentContext.pages,
        characters: documentProcessor.documentContext.characters,
      },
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
    if (
      documentProcessor.documentMessages.length > 0 &&
      !documentProcessor.isProcessing &&
      !documentProcessor.isUploading
    ) {
      // During integration transition, prioritize chat messages to avoid duplicates
      return chat.messages;
    }

    // Show document messages during processing, chat messages otherwise
    return documentProcessor.isProcessing || documentProcessor.isUploading
      ? [...chat.messages, ...documentProcessor.documentMessages]
      : chat.messages;
  }, [
    chat.messages,
    documentProcessor.documentMessages,
    documentProcessor.isProcessing,
    documentProcessor.isUploading,
  ]);

  // Integrate document messages when processing completes
  useEffect(() => {
    if (
      !documentProcessor.isProcessing &&
      !documentProcessor.isUploading &&
      documentProcessor.documentMessages.length > 0
    ) {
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
    messageIntegration,
  ]);

  // Handle input changes through persistent input manager
  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      persistentInput.handleChange(event.target.value);
    },
    [persistentInput]
  );

  // Handle form submission
  const handleSubmit = useCallback(
    async (event?: React.FormEvent) => {
      if (event) {
        event.preventDefault();
      }

      // Block submission only during processing, not during upload
      if (documentProcessor.isProcessing) {
        return;
      }

      // Allow submission during upload - upload happens in background
      if (chat.isLoading) {
        return;
      }

      const currentInput = persistentInput.getValue();
      if (!currentInput.trim()) {
        return;
      }

      // CRITICAL FIX: Clear input BEFORE submission for immediate UI feedback
      persistentInput.clear('before submission for immediate UX');

      // CRITICAL FIX: Pass current input directly to avoid stale closure issues
      // This ensures the exact text the user typed gets sent, not stale state
      await chat.handleSubmit(undefined, currentInput.trim());

      // Input already cleared above
    },
    [chat, persistentInput, documentProcessor.isProcessing]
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
    [persistentInput]
  );

  // Handle file upload
  const handleFileUpload = useCallback(
    async (file: File) => {
      // Document upload should NOT lock input - it's a background operation
      // Users should be able to continue typing while upload happens

      try {
        // CRITICAL FIX: Upload document WITHOUT automatic query submission
        // This prevents the ~10 second premature submission bug
        await documentProcessor.processDocument(file, undefined, allMessages);

        // Input is preserved and never automatically cleared
        // User retains full control over when to submit their prompt
      } catch (_error) {
        toast.error('Document upload failed');
      }
      // No finally block needed - no locking to clean up
    },
    [documentProcessor, allMessages]
  );

  // Handle file selection
  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }

      handleFileUpload(file);

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    },
    [handleFileUpload]
  );

  // Handle document removal
  const handleRemoveDocument = useCallback(() => {
    documentProcessor.removeDocument();
  }, [documentProcessor]);

  // Handle workspace upload (mock)
  const handleWorkspaceUpload = useCallback(() => {
    toast.info('Coming Soon', {
      description:
        'Workspace document integration is currently in development.',
      duration: 4000,
    });
  }, []);

  // Handle device upload
  const handleDeviceUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Handle combined upload + query submission (explicit user action)
  const _handleUploadAndQuery = useCallback(
    async (file: File) => {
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
        await documentProcessor.processDocument(
          file,
          currentInput.trim(),
          allMessages
        );

        // Clear input since it was submitted with the document
        persistentInput.clear('query submitted with document');

        toast.success('Document uploaded and question submitted');
      } catch (_error) {
        toast.error('Failed to upload document and submit question');
      }
    },
    [persistentInput, documentProcessor, allMessages, handleFileUpload]
  );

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

        // Block submission during loading but allow typing
        if (chat.isLoading || documentProcessor.isProcessing) {
          return;
        }

        handleSubmit();
      }
    },
    [handleSubmit, chat.isLoading, documentProcessor.isProcessing]
  );

  // Enhanced scroll management system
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
  }, [persistentInput.value]);

  // Auto-scroll logic
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const currentMessageCount = allMessages.length;
    const isNewMessage = currentMessageCount > previousMessageCountRef.current;
    previousMessageCountRef.current = currentMessageCount;

    const shouldAutoScroll =
      (!isUserScrolling && isNewMessage) ||
      (chat.isLoading && !isUserScrolling) ||
      currentMessageCount === 1;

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
      <div className="mx-auto max-w-6xl">
        <Card className="flex h-[calc(100vh-2rem)] flex-col border-0 bg-white shadow-xl">
          <CardHeader className="flex-shrink-0 border-b bg-white px-6 py-4">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-primary-700 shadow-lg">
                  <MessageCircle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="font-semibold text-neutral-900 text-xl">
                    Evalia AI Assistant
                  </h1>
                  <p className="text-neutral-500 text-sm">
                    Intelligent Document Analysis
                  </p>
                </div>
              </CardTitle>

              <div className="flex items-center gap-3">
                {documentProcessor.documentContext && (
                  <div className="flex items-center gap-2 rounded-lg border border-success-200 bg-success-50 px-3 py-2">
                    <FileText className="h-4 w-4 text-success-600" />
                    <div className="text-sm">
                      <div className="font-medium text-success-900">
                        {documentProcessor.documentContext.fileName}
                      </div>
                      <div className="text-success-600">
                        {documentProcessor.documentContext.pages} pages
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveDocument}
                      className="h-6 w-6 p-0 hover:bg-success-100"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col overflow-hidden p-0">
            <div className="relative flex-1">
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="absolute inset-0 overflow-y-auto"
              >
                <div className="space-y-6 p-6">
                  {documentProcessor.isUploading && (
                    <div className="py-8 text-center">
                      <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-primary-200 border-t-primary-600" />
                      <p className="text-neutral-600">Uploading document...</p>
                    </div>
                  )}

                  {allMessages.length === 0 &&
                    !documentProcessor.isUploading && (
                      <div className="py-12 text-center">
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-primary-600 shadow-lg">
                          <MessageCircle className="h-8 w-8 text-white" />
                        </div>
                        <h3 className="mb-2 font-semibold text-lg text-neutral-900">
                          Welcome to Evalia AI
                        </h3>
                        <p className="mx-auto max-w-md text-neutral-600">
                          {documentProcessor.documentContext
                            ? 'Your document has been uploaded successfully. Ask me anything about it!'
                            : 'Upload a document or start a conversation to begin analyzing your content with AI.'}
                        </p>
                      </div>
                    )}

                  {allMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`flex max-w-[80%] gap-3 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        <div className="flex-shrink-0">
                          {message.role === 'user' ? (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-600 shadow-md">
                              <User className="h-5 w-5 text-white" />
                            </div>
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-success-500 to-success-600 shadow-md">
                              <Bot className="h-5 w-5 text-white" />
                            </div>
                          )}
                        </div>
                        <div
                          className={`space-y-2 ${message.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-neutral-500 text-xs">
                              {message.role === 'user' ? 'You' : 'Evalia AI'}
                            </span>
                            <span className="text-neutral-400 text-xs">
                              {new Date().toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div
                            className={`word-wrap relative break-words ${
                              message.role === 'user'
                                ? 'rounded-2xl rounded-br-md bg-primary-600 text-white'
                                : 'rounded-2xl rounded-bl-md border border-neutral-200 bg-white text-neutral-900 shadow-sm'
                            } px-4 py-3`}
                          >
                            {message.parts?.map((part, i) => (
                              <div
                                key={`${message.id}-${i}`}
                                className={`whitespace-pre-wrap leading-relaxed ${
                                  message.role === 'user'
                                    ? 'text-white'
                                    : 'text-neutral-900'
                                }`}
                              >
                                {part.text}
                              </div>
                            ))}
                          </div>
                          {message.role === 'assistant' && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  handleCopyMessage(message.id, message.content)
                                }
                                className="h-7 px-2 text-xs transition-colors hover:bg-neutral-100"
                              >
                                {copiedMessageId === message.id ? (
                                  <>
                                    <Check className="mr-1 h-3 w-3 text-success-600" />
                                    <span className="text-success-600">
                                      Copied
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="mr-1 h-3 w-3 text-neutral-500" />
                                    <span className="text-neutral-500">
                                      Copy
                                    </span>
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
                      <div className="flex max-w-[80%] gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-success-500 to-success-600 shadow-md">
                          <Bot className="h-5 w-5 text-white" />
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-neutral-500 text-xs">
                              Evalia AI
                            </span>
                            <span className="text-neutral-400 text-xs">
                              typing...
                            </span>
                          </div>
                          <div className="rounded-2xl rounded-bl-md border border-neutral-200 bg-white px-4 py-3 shadow-sm">
                            <div className="flex items-center space-x-2">
                              <div className="h-2 w-2 animate-bounce rounded-full bg-neutral-400" />
                              <div
                                className="h-2 w-2 animate-bounce rounded-full bg-neutral-400"
                                style={{ animationDelay: '0.2s' }}
                              />
                              <div
                                className="h-2 w-2 animate-bounce rounded-full bg-neutral-400"
                                style={{ animationDelay: '0.4s' }}
                              />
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
                <div className="absolute right-4 bottom-4 z-10">
                  <Button
                    size="sm"
                    onClick={() => scrollToBottom(true)}
                    className="rounded-full bg-primary-600 p-3 text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-primary-700"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Input Form */}
            <div className="flex-shrink-0 border-t bg-white p-4">
              <form
                onSubmit={handleSubmit}
                className="mx-auto flex max-w-4xl gap-3"
              >
                <div className="relative flex-1">
                  <Textarea
                    ref={textareaRef}
                    value={persistentInput.value}
                    placeholder={
                      documentProcessor.documentContext
                        ? 'Ask questions about the document... (⏎ to send, ⇧⏎ for new line)'
                        : 'Ask me anything, or upload a document for analysis... (⏎ to send, ⇧⏎ for new line)'
                    }
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    disabled={documentProcessor.isProcessing}
                    className="max-h-32 min-h-[3rem] resize-none rounded-xl border-neutral-300 px-4 py-3 transition-all duration-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                    rows={1}
                  />
                  {/* Processing indicator - only shows during query processing */}
                  {(persistentInput.isLocked ||
                    documentProcessor.isProcessing) && (
                    <div className="absolute right-2 bottom-2 rounded bg-neutral-100 px-2 py-1 text-neutral-500 text-xs">
                      Processing query...
                    </div>
                  )}
                  {/* Upload Status Indicator - non-blocking background operation */}
                  {documentProcessor.isUploading && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-blue-600 text-xs">
                      <div className="h-3 w-3 animate-spin rounded-full border border-blue-600 border-t-transparent" />
                      Uploading in background...
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <SimplePromptLibrary
                    onPromptSelect={handlePromptSelect}
                    disabled={chat.isLoading}
                    className="rounded-xl border-neutral-300 transition-all duration-200 hover:border-primary-500 hover:bg-primary-50"
                  />

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={
                          chat.isLoading || documentProcessor.isUploading
                        }
                        className="rounded-xl border-neutral-300 transition-all duration-200 hover:border-primary-500 hover:bg-primary-50"
                        size="icon"
                      >
                        <Paperclip className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuItem
                        onClick={handleWorkspaceUpload}
                        className="flex cursor-pointer items-center gap-2"
                      >
                        <Folder className="h-4 w-4" />
                        <span>Add from Workspace</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={handleDeviceUpload}
                        className="flex cursor-pointer items-center gap-2"
                      >
                        <Upload className="h-4 w-4" />
                        <span>Upload from your device</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    type="submit"
                    disabled={
                      chat.isLoading ||
                      documentProcessor.isProcessing ||
                      !persistentInput.value.trim()
                    }
                    className="rounded-xl bg-primary-600 transition-all duration-200 hover:bg-primary-700 disabled:bg-neutral-300"
                    size="icon"
                  >
                    {chat.isLoading || documentProcessor.isProcessing ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <Send className="h-4 w-4" />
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
            <div className="mx-6 mb-4 rounded-lg border border-red-200 bg-red-50 p-4">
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
