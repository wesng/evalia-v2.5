'use client';

import { useState, useCallback } from 'react';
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
      setPrompts(data.prompts || []);
      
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
      
      // Add the new prompt to the current list
      setPrompts(prev => [data.prompt, ...prev]);
      
      return data.prompt;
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

      // Update the prompt's usage count in local state
      setPrompts(prev => 
        prev.map(prompt => 
          prompt.id === promptId 
            ? { ...prompt, usageCount: prompt.usageCount + 1, lastUsedAt: new Date().toISOString() }
            : prompt
        )
      );
    } catch (err) {
      console.error('Error tracking prompt usage:', err);
      // Don't throw error here as it's not critical to the user experience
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
      
      // Update the prompt in local state
      setPrompts(prev => 
        prev.map(prompt => 
          prompt.id === promptId ? data.prompt : prompt
        )
      );
      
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

      // Remove the prompt from local state
      setPrompts(prev => prev.filter(prompt => prompt.id !== promptId));
      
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
    fetchAnalytics,
  };
}; 