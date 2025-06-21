'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Badge } from '@repo/design-system/components/ui/badge';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { Separator } from '@repo/design-system/components/ui/separator';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import {
  Search,
  Plus,
  Filter,
  Clock,
  Building2,
  User,
  Sparkles,
  ChevronDown,
  FileText,
  Shield,
  BookOpen,
  Zap,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { cn } from '@repo/design-system/lib/utils';
import { toast } from 'sonner';
import { usePromptLibrary } from './hooks/use-prompt-library';
import { CreatePromptModal } from './create-prompt-modal';

// Type definitions
export interface PromptLibrary {
  id: string;
  title: string;
  description?: string;
  content: string;
  category: string;
  scope: 'PERSONAL' | 'COMPANY' | 'EVALIA';
  tags: string[];
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
}

type FilterScope = 'ALL' | 'PERSONAL' | 'COMPANY' | 'EVALIA';
type SortOption = 'RECENT' | 'POPULAR' | 'ALPHABETICAL' | 'CREATED';

interface PromptLibraryDropdownProps {
  onPromptSelect: (promptContent: string) => void;
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  DPA: Shield,
  SOC2: FileText,
  TERMS_OF_SERVICE: BookOpen,
  PRIVACY_POLICY: Eye,
  COMPLIANCE: AlertTriangle,
  RISK_ASSESSMENT: Zap,
  CONTRACT_REVIEW: FileText,
  VENDOR_ASSESSMENT: Building2,
  SECURITY_AUDIT: Shield,
  GENERAL: Sparkles,
};

const SCOPE_LABELS: Record<FilterScope, string> = {
  ALL: 'All Prompts',
  PERSONAL: 'You',
  COMPANY: 'Company',
  EVALIA: 'Evalia',
};

export const PromptLibraryDropdown = ({ onPromptSelect }: PromptLibraryDropdownProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScope, setSelectedScope] = useState<FilterScope>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('RECENT');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const {
    prompts,
    isLoading,
    error,
    analytics,
    fetchPrompts,
    createPrompt,
    trackPromptUsage,
  } = usePromptLibrary();

  // Fetch prompts on component mount and when filters change
  useEffect(() => {
    const params = {
      scope: selectedScope === 'ALL' ? undefined : selectedScope,
      category: selectedCategory === 'ALL' ? undefined : selectedCategory,
      search: searchQuery || undefined,
      limit: 50,
    };
    
    fetchPrompts(params);
  }, [selectedScope, selectedCategory, searchQuery, fetchPrompts]);

  // Filter and sort prompts
  const filteredAndSortedPrompts = useMemo(() => {
    let filtered = [...prompts];

    // Apply local search filtering if needed
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (prompt) =>
          prompt.title.toLowerCase().includes(query) ||
          prompt.description?.toLowerCase().includes(query) ||
          prompt.tags.some((tag: string) => tag.toLowerCase().includes(query))
      );
    }

    // Sort prompts
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'POPULAR':
          return b.usageCount - a.usageCount;
        case 'ALPHABETICAL':
          return a.title.localeCompare(b.title);
        case 'CREATED':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'RECENT':
        default:
          return (
            new Date(b.lastUsedAt || b.updatedAt).getTime() -
            new Date(a.lastUsedAt || a.updatedAt).getTime()
          );
      }
    });

    return filtered;
  }, [prompts, searchQuery, sortBy]);

  // Handle prompt selection
  const handlePromptSelect = async (prompt: PromptLibrary) => {
    try {
      // Track usage analytics
      await trackPromptUsage(prompt.id);
      
      // Pass content to parent component
      onPromptSelect(prompt.content);
      
      toast.success(`"${prompt.title}" added to your message`);
    } catch (error) {
      console.error('Failed to track prompt usage:', error);
      // Still allow prompt selection even if tracking fails
      onPromptSelect(prompt.content);
      toast.success(`"${prompt.title}" added to your message`);
    }
  };

  // Handle prompt creation
  const handleCreatePrompt = async (promptData: {
    title: string;
    content: string;
    category: string;
    scope: 'PERSONAL' | 'COMPANY';
    description?: string;
    tags?: string[];
  }) => {
    try {
      await createPrompt(promptData);
      toast.success('Prompt created successfully!');
      setIsCreateModalOpen(false);
      
      // Refresh prompts list
      fetchPrompts({
        scope: selectedScope === 'ALL' ? undefined : selectedScope,
        category: selectedCategory === 'ALL' ? undefined : selectedCategory,
        search: searchQuery || undefined,
        limit: 50,
      });
    } catch (error) {
      toast.error('Failed to create prompt. Please try again.');
    }
  };

  // Get unique categories from fetched prompts
  const availableCategories = useMemo(() => {
    const categories = new Set(prompts.map((prompt) => prompt.category));
    return Array.from(categories).sort();
  }, [prompts]);

  if (error) {
    return (
      <div className="p-6 text-center">
        <div className="text-red-600 mb-2">Failed to load prompts</div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => fetchPrompts({ limit: 50 })}
        >
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="max-h-[600px] flex flex-col">
      {/* Header */}
      <div className="p-4 bg-gradient-to-r from-primary-50 to-primary-100 border-b border-primary-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <h3 className="font-semibold text-primary-900">Prompt Library</h3>
          </div>
          <Button
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-primary-600 hover:bg-primary-700"
          >
            <Plus className="w-4 h-4 mr-1" />
            Create
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <Input
            placeholder="Search prompts, categories, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white border-neutral-300 focus:border-primary-500"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 bg-neutral-50 border-b border-neutral-200">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-neutral-600" />
            <span className="text-sm font-medium text-neutral-700">Filters:</span>
          </div>
          
          {/* Scope Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 h-8">
                {selectedScope === 'PERSONAL' && <User className="w-3 h-3" />}
                {selectedScope === 'COMPANY' && <Building2 className="w-3 h-3" />}
                {selectedScope === 'EVALIA' && <Sparkles className="w-3 h-3" />}
                <span className="text-xs">{SCOPE_LABELS[selectedScope]}</span>
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {Object.entries(SCOPE_LABELS).map(([scope, label]) => (
                <DropdownMenuItem
                  key={scope}
                  onClick={() => setSelectedScope(scope as FilterScope)}
                  className="text-sm"
                >
                  {scope === 'PERSONAL' && <User className="w-4 h-4 mr-2" />}
                  {scope === 'COMPANY' && <Building2 className="w-4 h-4 mr-2" />}
                  {scope === 'EVALIA' && <Sparkles className="w-4 h-4 mr-2" />}
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Category Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 h-8">
                <span className="text-xs">
                  {selectedCategory === 'ALL' ? 'All Categories' : selectedCategory}
                </span>
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem
                onClick={() => setSelectedCategory('ALL')}
                className="text-sm"
              >
                All Categories
              </DropdownMenuItem>
              <Separator className="my-1" />
              {availableCategories.map((category) => {
                const IconComponent = CATEGORY_ICONS[category] || FileText;
                return (
                  <DropdownMenuItem
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className="text-sm"
                  >
                    <IconComponent className="w-4 h-4 mr-2" />
                    {category.replace(/_/g, ' ')}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Sort Options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 h-8 ml-auto">
                <Clock className="w-3 h-3" />
                <span className="text-xs">
                  {sortBy === 'RECENT' && 'Recent'}
                  {sortBy === 'POPULAR' && 'Popular'}
                  {sortBy === 'ALPHABETICAL' && 'A-Z'}
                  {sortBy === 'CREATED' && 'Newest'}
                </span>
                <ChevronDown className="w-3 h-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-32">
              <DropdownMenuItem onClick={() => setSortBy('RECENT')} className="text-sm">
                <Clock className="w-4 h-4 mr-2" />
                Recent
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy('POPULAR')} className="text-sm">
                <Zap className="w-4 h-4 mr-2" />
                Popular
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy('ALPHABETICAL')} className="text-sm">
                <BookOpen className="w-4 h-4 mr-2" />
                A-Z
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setSortBy('CREATED')} className="text-sm">
                <Plus className="w-4 h-4 mr-2" />
                Newest
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Quick stats */}
        {analytics && (
          <div className="flex items-center gap-4 text-xs text-neutral-600">
            <span>{filteredAndSortedPrompts.length} prompts</span>
            {analytics.totalUsage > 0 && (
              <span>{analytics.totalUsage} total uses this month</span>
            )}
          </div>
        )}
      </div>

      {/* Prompts List */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="p-6 text-center">
            <div className="w-8 h-8 border-2 border-primary-300 border-t-primary-600 rounded-full animate-spin mx-auto mb-2"></div>
            <div className="text-sm text-neutral-600">Loading prompts...</div>
          </div>
        ) : filteredAndSortedPrompts.length === 0 ? (
          <div className="p-6 text-center">
            <Sparkles className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
            <h4 className="font-medium text-neutral-900 mb-2">No prompts found</h4>
            <p className="text-sm text-neutral-600 mb-4">
              {searchQuery || selectedScope !== 'ALL' || selectedCategory !== 'ALL'
                ? 'Try adjusting your filters or search query'
                : 'Create your first prompt to get started'}
            </p>
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-primary-600 hover:bg-primary-700"
            >
              <Plus className="w-4 h-4 mr-1" />
              Create Prompt
            </Button>
          </div>
        ) : (
          <div className="p-2">
            {filteredAndSortedPrompts.map((prompt) => {
              const IconComponent = CATEGORY_ICONS[prompt.category] || FileText;
              
              return (
                <button
                  key={prompt.id}
                  onClick={() => handlePromptSelect(prompt)}
                  className={cn(
                    'w-full p-3 rounded-lg text-left transition-all duration-200 mb-2',
                    'hover:bg-primary-50 hover:border-primary-200 border border-transparent',
                    'focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                      <div
                        className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center',
                          prompt.scope === 'EVALIA' && 'bg-primary-100 text-primary-600',
                          prompt.scope === 'COMPANY' && 'bg-blue-100 text-blue-600',
                          prompt.scope === 'PERSONAL' && 'bg-green-100 text-green-600'
                        )}
                      >
                        <IconComponent className="w-4 h-4" />
                      </div>
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-neutral-900 truncate">
                          {prompt.title}
                        </h4>
                        <div className="flex items-center gap-1">
                          {prompt.scope === 'EVALIA' && (
                            <Badge variant="secondary" className="text-xs bg-primary-100 text-primary-700 border-primary-200">
                              <Sparkles className="w-3 h-3 mr-1" />
                              Evalia
                            </Badge>
                          )}
                          {prompt.scope === 'COMPANY' && (
                            <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700 border-blue-200">
                              <Building2 className="w-3 h-3 mr-1" />
                              Company
                            </Badge>
                          )}
                          {prompt.scope === 'PERSONAL' && (
                            <Badge variant="secondary" className="text-xs bg-green-100 text-green-700 border-green-200">
                              <User className="w-3 h-3 mr-1" />
                              Personal
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      {prompt.description && (
                        <p className="text-sm text-neutral-600 mb-2 line-clamp-2">
                          {prompt.description}
                        </p>
                      )}
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {prompt.tags.slice(0, 2).map((tag: string) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="text-xs px-2 py-0.5 bg-neutral-50 text-neutral-600 border-neutral-300"
                            >
                              {tag}
                            </Badge>
                          ))}
                          {prompt.tags.length > 2 && (
                            <span className="text-xs text-neutral-500">
                              +{prompt.tags.length - 2} more
                            </span>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-3 text-xs text-neutral-500">
                          {prompt.usageCount > 0 && (
                            <span className="flex items-center gap-1">
                              <Zap className="w-3 h-3" />
                              {prompt.usageCount}
                            </span>
                          )}
                          <span>
                            {new Date(prompt.lastUsedAt || prompt.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Create Prompt Modal */}
      <CreatePromptModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreatePrompt}
        availableCategories={availableCategories}
      />
    </div>
  );
}; 