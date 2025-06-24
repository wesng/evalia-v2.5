'use client';

import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import type { PromptLibrary } from '../prompt-library-dropdown';

interface PromptLibraryParams {
  scope?: 'PERSONAL' | 'COMPANY' | 'EVALIA';
  category?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

interface CreatePromptData {
  title: string;
  content: string;
  category: string;
  scope: 'PERSONAL' | 'COMPANY';
  description?: string;
  tags?: string[];
}

interface Analytics {
  totalUsage: number;
  popularPrompts: PromptLibrary[];
  totalPrompts: number;
}

export const usePromptLibrary = () => {
  const [prompts, setPrompts] = useState<PromptLibrary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const promptCache = useRef(new Map<string, PromptLibrary>());

  const fetchPrompts = useCallback(async (params: PromptLibraryParams = {}) => {
    setIsLoading(true);
    setError(null);

    try {
      const searchParams = new URLSearchParams();
      
      if (params.scope) searchParams.append('scope', params.scope);
      if (params.category) searchParams.append('category', params.category);
      if (params.search) searchParams.append('search', params.search);
      if (params.limit) searchParams.append('limit', params.limit.toString());
      if (params.offset) searchParams.append('offset', params.offset.toString());

      const response = await fetch(`/api/prompt-library?${searchParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch prompts: ${response.statusText}`);
      }

      const data = await response.json();
      const fetchedPrompts = data.prompts || [];
      setPrompts(fetchedPrompts);
      
      // Pre-fetch content for all fetched prompts in the background
      if (fetchedPrompts.length > 0) {
        const promises = fetchedPrompts
          .filter((p: PromptLibrary) => !promptCache.current.has(p.id) || !promptCache.current.get(p.id)?.content)
          .map((p: PromptLibrary) => fetchPromptContent(p.id));

        Promise.allSettled(promises).then(results => {
          console.log('[PromptLibrary] Pre-fetching complete.', {
            successful: results.filter(r => r.status === 'fulfilled').length,
            failed: results.filter(r => r.status === 'rejected').length,
          });
        });
      }

      // Optionally set analytics if provided
      if (data.analytics) {
        setAnalytics(data.analytics);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch prompts';
      setError(errorMessage);
      console.error('Error fetching prompts:', err);
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createPrompt = useCallback(async (promptData: CreatePromptData) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/prompt-library', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(promptData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to create prompt: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Add the new prompt to the current list and cache
      const newPrompt = data.prompt;
      setPrompts(prev => [newPrompt, ...prev]);
      promptCache.current.set(newPrompt.id, newPrompt);
      
      return newPrompt;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create prompt';
      setError(errorMessage);
      console.error('Error creating prompt:', err);
      throw err; // Re-throw to handle in component
    } finally {
      setIsLoading(false);
    }
  }, []);

  const trackPromptUsage = useCallback(async (promptId: string) => {
    try {
      const response = await fetch(`/api/prompt-library/${promptId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to track usage: ${response.statusText}`);
      }

      const data = await response.json();
      const fullPrompt = data.prompt;

      // Update the prompt in the cache
      promptCache.current.set(promptId, fullPrompt);

      // Update the prompt's usage count in local state
      setPrompts(prev => 
        prev.map(prompt => 
          prompt.id === promptId 
            ? { ...prompt, usageCount: fullPrompt.usageCount, lastUsedAt: fullPrompt.lastUsedAt, content: fullPrompt.content }
            : prompt
        )
      );

      return fullPrompt;
    } catch (err) {
      console.error('Error tracking prompt usage:', err);
      throw err; // Re-throw to handle in component
    }
  }, []);

  const fetchPromptContent = useCallback(async (promptId: string) => {
    // Return from cache if available
    if (promptCache.current.has(promptId) && promptCache.current.get(promptId)?.content) {
      return promptCache.current.get(promptId)!;
    }

    try {
      const response = await fetch(`/api/prompt-library/${promptId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch prompt content: ${response.statusText}`);
      }

      const data = await response.json();
      const fullPrompt = data.prompt;

      // Update cache
      promptCache.current.set(promptId, fullPrompt);

      // Update the specific prompt in the main state
      setPrompts(prev => prev.map(p => p.id === promptId ? fullPrompt : p));

      return fullPrompt;
    } catch (err) {
      console.error('Error fetching prompt content:', err);
      throw err;
    }
  }, []);

  const updatePrompt = useCallback(async (promptId: string, updates: Partial<CreatePromptData>) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/prompt-library/${promptId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to update prompt: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Update the prompt in local state and cache
      setPrompts(prev => 
        prev.map(prompt => 
          prompt.id === promptId ? data.prompt : prompt
        )
      );
      promptCache.current.set(promptId, data.prompt);
      
      return data.prompt;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update prompt';
      setError(errorMessage);
      console.error('Error updating prompt:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const deletePrompt = useCallback(async (promptId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/prompt-library/${promptId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to delete prompt: ${response.statusText}`);
      }

      // Remove the prompt from local state and cache
      setPrompts(prev => prev.filter(prompt => prompt.id !== promptId));
      promptCache.current.delete(promptId);
      
      toast.success('Prompt deleted successfully');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete prompt';
      setError(errorMessage);
      console.error('Error deleting prompt:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchAnalytics = useCallback(async (timeframe: string = '30d', metric: string = 'usage') => {
    try {
      const searchParams = new URLSearchParams();
      searchParams.append('timeframe', timeframe);
      searchParams.append('metric', metric);

      const response = await fetch(`/api/prompt-library/analytics?${searchParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch analytics: ${response.statusText}`);
      }

      const data = await response.json();
      setAnalytics(data.analytics);
      
      return data.analytics;
    } catch (err) {
      console.error('Error fetching analytics:', err);
      // Don't show error toast for analytics as it's not critical
      return null;
    }
  }, []);

  return {
    prompts,
    isLoading,
    error,
    analytics,
    fetchPrompts,
    createPrompt,
    updatePrompt,
    deletePrompt,
    trackPromptUsage,
    fetchPromptContent,
    fetchAnalytics,
  };
}; 