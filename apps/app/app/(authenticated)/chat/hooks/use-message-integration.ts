import { useCallback } from 'react';
import { Message } from './use-custom-chat';

export const useMessageIntegration = () => {
  const integrateMessages = useCallback((
    chatMessages: Message[],
    documentMessages: Message[],
    setMessages: (messages: Message[] | ((prev: Message[]) => Message[])) => void
  ) => {
    if (documentMessages.length === 0) {
      return;
    }

    // Safe integration without triggering useChat side effects
    setMessages(prev => {
      // Get existing message IDs to prevent duplicates
      const existingIds = new Set(prev.map(m => m.id));
      
      // Filter out messages that already exist
      const newMessages = documentMessages.filter(m => !existingIds.has(m.id));
      
      if (newMessages.length === 0) {
        return prev; // No new messages to add
      }

      console.log(`[MessageIntegration] Integrating ${newMessages.length} new messages`);
      
      // Merge messages maintaining chronological order
      const allMessages = [...prev, ...newMessages];
      
      // Sort by timestamp (extracted from ID which is based on Date.now())
      return allMessages.sort((a, b) => {
        const timeA = parseInt(a.id);
        const timeB = parseInt(b.id);
        return timeA - timeB;
      });
    });
  }, []);

  const clearDocumentMessages = useCallback((
    clearDocumentMessagesCallback: () => void
  ) => {
    // Clear document messages after successful integration
    clearDocumentMessagesCallback();
    console.log('[MessageIntegration] Cleared document messages after integration');
  }, []);

  return {
    integrateMessages,
    clearDocumentMessages
  };
}; 