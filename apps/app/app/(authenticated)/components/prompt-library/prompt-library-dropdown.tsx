'use client';

import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { Input } from '@repo/design-system/components/ui/input';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { Separator } from '@repo/design-system/components/ui/separator';
import { cn } from '@repo/design-system/lib/utils';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  ChevronDown,
  Clock,
  Eye,
  FileText,
  Filter,
  Plus,
  Search,
  Shield,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CreatePromptModal } from './create-prompt-modal';
import { usePromptLibrary } from './hooks/use-prompt-library';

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

export const PromptLibraryDropdown = ({
  onPromptSelect,
}: PromptLibraryDropdownProps) => {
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
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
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
    } catch (_error) {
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
    } catch (_error) {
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
        <div className="mb-2 text-red-600">Failed to load prompts</div>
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
    <div className="flex max-h-[600px] flex-col">
      {/* Header */}
      <div className="border-primary-200 border-b bg-gradient-to-r from-primary-50 to-primary-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <h3 className="font-semibold text-primary-900">Prompt Library</h3>
          </div>
          <Button
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-primary-600 hover:bg-primary-700"
          >
            <Plus className="mr-1 h-4 w-4" />
            Create
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 transform text-neutral-400" />
          <Input
            placeholder="Search prompts, categories, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border-neutral-300 bg-white pl-10 focus:border-primary-500"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="border-neutral-200 border-b bg-neutral-50 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-neutral-600" />
            <span className="font-medium text-neutral-700 text-sm">
              Filters:
            </span>
          </div>

          {/* Scope Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1">
                {selectedScope === 'PERSONAL' && <User className="h-3 w-3" />}
                {selectedScope === 'COMPANY' && (
                  <Building2 className="h-3 w-3" />
                )}
                {selectedScope === 'EVALIA' && <Sparkles className="h-3 w-3" />}
                <span className="text-xs">{SCOPE_LABELS[selectedScope]}</span>
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {Object.entries(SCOPE_LABELS).map(([scope, label]) => (
                <DropdownMenuItem
                  key={scope}
                  onClick={() => setSelectedScope(scope as FilterScope)}
                  className="text-sm"
                >
                  {scope === 'PERSONAL' && <User className="mr-2 h-4 w-4" />}
                  {scope === 'COMPANY' && (
                    <Building2 className="mr-2 h-4 w-4" />
                  )}
                  {scope === 'EVALIA' && <Sparkles className="mr-2 h-4 w-4" />}
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Category Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1">
                <span className="text-xs">
                  {selectedCategory === 'ALL'
                    ? 'All Categories'
                    : selectedCategory}
                </span>
                <ChevronDown className="h-3 w-3" />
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
                    <IconComponent className="mr-2 h-4 w-4" />
                    {category.replace(/_/g, ' ')}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Sort Options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="ml-auto h-8 gap-1">
                <Clock className="h-3 w-3" />
                <span className="text-xs">
                  {sortBy === 'RECENT' && 'Recent'}
                  {sortBy === 'POPULAR' && 'Popular'}
                  {sortBy === 'ALPHABETICAL' && 'A-Z'}
                  {sortBy === 'CREATED' && 'Newest'}
                </span>
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-32">
              <DropdownMenuItem
                onClick={() => setSortBy('RECENT')}
                className="text-sm"
              >
                <Clock className="mr-2 h-4 w-4" />
                Recent
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setSortBy('POPULAR')}
                className="text-sm"
              >
                <Zap className="mr-2 h-4 w-4" />
                Popular
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setSortBy('ALPHABETICAL')}
                className="text-sm"
              >
                <BookOpen className="mr-2 h-4 w-4" />
                A-Z
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setSortBy('CREATED')}
                className="text-sm"
              >
                <Plus className="mr-2 h-4 w-4" />
                Newest
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Quick stats */}
        {analytics && (
          <div className="flex items-center gap-4 text-neutral-600 text-xs">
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
            <div className="mx-auto mb-2 h-8 w-8 animate-spin rounded-full border-2 border-primary-300 border-t-primary-600" />
            <div className="text-neutral-600 text-sm">Loading prompts...</div>
          </div>
        ) : filteredAndSortedPrompts.length === 0 ? (
          <div className="p-6 text-center">
            <Sparkles className="mx-auto mb-3 h-12 w-12 text-neutral-300" />
            <h4 className="mb-2 font-medium text-neutral-900">
              No prompts found
            </h4>
            <p className="mb-4 text-neutral-600 text-sm">
              {searchQuery ||
              selectedScope !== 'ALL' ||
              selectedCategory !== 'ALL'
                ? 'Try adjusting your filters or search query'
                : 'Create your first prompt to get started'}
            </p>
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-primary-600 hover:bg-primary-700"
            >
              <Plus className="mr-1 h-4 w-4" />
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
                    'mb-2 w-full rounded-lg p-3 text-left transition-all duration-200',
                    'border border-transparent hover:border-primary-200 hover:bg-primary-50',
                    'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex-shrink-0">
                      <div
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-lg',
                          prompt.scope === 'EVALIA' &&
                            'bg-primary-100 text-primary-600',
                          prompt.scope === 'COMPANY' &&
                            'bg-blue-100 text-blue-600',
                          prompt.scope === 'PERSONAL' &&
                            'bg-green-100 text-green-600'
                        )}
                      >
                        <IconComponent className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <h4 className="truncate font-medium text-neutral-900">
                          {prompt.title}
                        </h4>
                        <div className="flex items-center gap-1">
                          {prompt.scope === 'EVALIA' && (
                            <Badge
                              variant="secondary"
                              className="border-primary-200 bg-primary-100 text-primary-700 text-xs"
                            >
                              <Sparkles className="mr-1 h-3 w-3" />
                              Evalia
                            </Badge>
                          )}
                          {prompt.scope === 'COMPANY' && (
                            <Badge
                              variant="secondary"
                              className="border-blue-200 bg-blue-100 text-blue-700 text-xs"
                            >
                              <Building2 className="mr-1 h-3 w-3" />
                              Company
                            </Badge>
                          )}
                          {prompt.scope === 'PERSONAL' && (
                            <Badge
                              variant="secondary"
                              className="border-green-200 bg-green-100 text-green-700 text-xs"
                            >
                              <User className="mr-1 h-3 w-3" />
                              Personal
                            </Badge>
                          )}
                        </div>
                      </div>

                      {prompt.description && (
                        <p className="mb-2 line-clamp-2 text-neutral-600 text-sm">
                          {prompt.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {prompt.tags.slice(0, 2).map((tag: string) => (
                            <Badge
                              key={tag}
                              variant="outline"
                              className="border-neutral-300 bg-neutral-50 px-2 py-0.5 text-neutral-600 text-xs"
                            >
                              {tag}
                            </Badge>
                          ))}
                          {prompt.tags.length > 2 && (
                            <span className="text-neutral-500 text-xs">
                              +{prompt.tags.length - 2} more
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-neutral-500 text-xs">
                          {prompt.usageCount > 0 && (
                            <span className="flex items-center gap-1">
                              <Zap className="h-3 w-3" />
                              {prompt.usageCount}
                            </span>
                          )}
                          <span>
                            {new Date(
                              prompt.lastUsedAt || prompt.updatedAt
                            ).toLocaleDateString()}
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
