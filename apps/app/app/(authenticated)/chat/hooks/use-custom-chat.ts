import { useState, useCallback } from 'react';

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  parts?: Array<{
    type: 'text' | 'tool-invocation';
    text?: string;
    toolInvocation?: any;
  }>;
}

export interface ChatConfig {
  api: string;
  body?: any;
}

export const useCustomChat = (config: ChatConfig) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const handleInputChange = useCallback((event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
  }, []);

  const handleSubmit = useCallback(async (event?: React.FormEvent, overrideInput?: string) => {
    if (event) {
      event.preventDefault();
    }
    
    // Use override input if provided, otherwise fall back to current input
    const currentInput = overrideInput || input;
    
    console.log('[UseCustomChat] Submitting with input:', {
      overrideInput,
      currentInput: currentInput.slice(0, 100) + '...',
      hookInput: input.slice(0, 100) + '...',
      usingOverride: !!overrideInput
    });
    
    if (!currentInput.trim()) {
      console.warn('[UseCustomChat] Blocked submission - empty input');
      return;
    }

    // Prevent multiple submissions
    if (isLoading) {
      console.warn('[UseCustomChat] Blocked submission - already loading');
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: currentInput.trim(),
      parts: [{ type: 'text', text: currentInput.trim() }]
    };

    // Clear input immediately for better UX
    setInput('');
    
    // Start loading
    setIsLoading(true);
    setError(null);

    // Add user message immediately
    setMessages(prevMessages => [...prevMessages, userMessage]);

    try {
      // CRITICAL FIX: Build request body with only non-empty messages
      const currentMessages = await new Promise<Message[]>((resolve) => {
        setMessages(prev => {
          resolve(prev);
          return prev;
        });
      });

      const requestBody = {
        messages: currentMessages
          .filter(m => m.content.trim().length > 0) // Filter out empty messages
          .map(m => ({
            role: m.role,
            content: m.content.trim()
          })),
        ...config.body
      };

      console.log('[UseCustomChat] Sending request with', requestBody.messages.length, 'non-empty messages');

      const response = await fetch(config.api, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[UseCustomChat] API Error:', response.status, errorText);
        throw new Error(`Chat API failed with status ${response.status}: ${errorText}`);
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response body available');
      }

      let assistantMessage = '';
      const decoder = new TextDecoder();
      
      // CRITICAL FIX: Create assistant message placeholder ONCE, outside the streaming loop
      const assistantMessageId = `assistant-${Date.now()}`;
      const assistantMessagePlaceholder: Message = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        parts: [{ type: 'text', text: '' }]
      };

      // Add assistant placeholder once
      setMessages(prev => [...prev, assistantMessagePlaceholder]);

      // Stream response content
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
                
                // Update ONLY the specific assistant message
                setMessages(prev => prev.map(m => 
                  m.id === assistantMessageId 
                    ? { ...m, content: assistantMessage, parts: [{ type: 'text', text: assistantMessage }] }
                    : m
                ));
              }
            } catch (e) {
              // Ignore parsing errors for partial chunks
              console.warn('[UseCustomChat] Failed to parse streaming chunk:', line, e);
            }
          }
          
          // Also handle completion events
          if (line.startsWith('d:') || line.startsWith('e:')) {
            try {
              const jsonStr = line.slice(2);
              const eventData = JSON.parse(jsonStr);
              
              if (eventData.finishReason) {
                console.log('[UseCustomChat] Stream completed:', eventData.finishReason);
                // Stream is complete, final content should already be set
              }
            } catch (e) {
              // Ignore parsing errors for completion events
            }
          }
        }
      }

      console.log('[UseCustomChat] Response completed successfully');

      // CRITICAL FIX: Ensure we have content after streaming completes
      if (assistantMessage.trim().length === 0) {
        console.warn('[UseCustomChat] No content received from streaming response');
        
        // Update message to show error state
        setMessages(prev => prev.map(m => 
          m.id === assistantMessageId 
            ? { ...m, content: 'Sorry, I encountered an issue generating a response. Please try again.', parts: [{ type: 'text', text: 'Sorry, I encountered an issue generating a response. Please try again.' }] }
            : m
        ));
        
        setError(new Error('No content received from AI response'));
      }

    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error('Unknown error occurred');
      setError(errorObj);
      console.error('[CustomChat] Error:', errorObj);
      
      // CRITICAL FIX: Remove failed user message on error to prevent state corruption
      setMessages(prev => prev.filter(m => m.id !== userMessage.id));
      
      // Restore input on error so user can retry
      setInput(currentInput);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, config.api, config.body]);

  return {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    setMessages
  };
}; 