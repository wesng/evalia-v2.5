'use client';

import { Button } from '@repo/design-system/components/ui/button';
import { Input } from '@repo/design-system/components/ui/input';
import { Badge } from '@repo/design-system/components/ui/badge';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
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
  Library,
} from 'lucide-react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { cn } from '@repo/design-system/lib/utils';
import { toast } from 'sonner';

// Type definitions
interface PromptLibrary {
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

interface SimplePromptLibraryProps {
  onPromptSelect: (promptContent: string) => void;
  disabled?: boolean;
  size?: 'default' | 'sm' | 'lg' | 'icon';
  variant?: 'default' | 'outline' | 'ghost';
  className?: string;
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

export const SimplePromptLibrary = ({
  onPromptSelect,
  disabled = false,
  size = 'icon',
  variant = 'outline',
  className,
}: SimplePromptLibraryProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [prompts, setPrompts] = useState<PromptLibrary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedScope, setSelectedScope] = useState<FilterScope>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('RECENT');

  // Fetch prompts from API
  const fetchPrompts = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const searchParams = new URLSearchParams();
      
      if (selectedScope !== 'ALL') searchParams.append('scope', selectedScope);
      if (selectedCategory !== 'ALL') searchParams.append('category', selectedCategory);
      if (searchQuery) searchParams.append('search', searchQuery);
      searchParams.append('limit', '50');

      const response = await fetch(`/api/prompt-library?${searchParams.toString()}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: response.statusText }));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setPrompts(data.prompts || []);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch prompts';
      setError(errorMessage);
      console.error('Error fetching prompts:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedScope, selectedCategory, searchQuery]);

  // Load prompts when component mounts or filters change
  useEffect(() => {
    if (isOpen) {
      fetchPrompts();
    }
  }, [isOpen, fetchPrompts]);

  // Filter and sort prompts
  const filteredAndSortedPrompts = useMemo(() => {
    let filtered = [...prompts];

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
  }, [prompts, sortBy]);

  // Handle prompt selection
  const handlePromptSelect = async (prompt: PromptLibrary) => {
    try {
      // Fetch the full prompt details including content
      const response = await fetch(`/api/prompt-library/${prompt.id}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch prompt details: ${response.statusText}`);
      }

      const data = await response.json();
      const fullPrompt = data.prompt;

      // Validate that we have content
      if (!fullPrompt.content || typeof fullPrompt.content !== 'string' || !fullPrompt.content.trim()) {
        throw new Error('Prompt content is empty or invalid');
      }
      
      // Pass content to parent component
      onPromptSelect(fullPrompt.content);
      
      toast.success(`"${prompt.title}" added to your message`);
      setIsOpen(false);
    } catch (error) {
      console.error('Failed to load prompt content:', error);
      
      // Show error to user
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      toast.error(`Failed to load prompt: ${errorMessage}`);
      
      // Don't close the dropdown on error so user can try again
    }
  };

  // Get unique categories from fetched prompts
  const availableCategories = useMemo(() => {
    const categories = new Set(prompts.map((prompt) => prompt.category));
    return Array.from(categories).sort();
  }, [prompts]);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          disabled={disabled}
          className={className}
          aria-label="Open prompt library"
        >
          <Library className="w-4 h-4" />
          {size !== 'icon' && <span className="ml-2">Prompt Library</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[400px] p-0 bg-white border border-neutral-200 shadow-xl rounded-xl overflow-hidden"
        side="top"
      >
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
            <div className="flex items-center gap-4 text-xs text-neutral-600">
              <span>{filteredAndSortedPrompts.length} prompts</span>
            </div>
          </div>

          {/* Prompts List */}
          <div className="flex-1 min-h-0">
            <ScrollArea className="h-[300px]">
                {error ? (
                  <div className="p-6 text-center">
                    <div className="text-red-600 mb-2">Failed to load prompts</div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchPrompts}
                    >
                      Try Again
                    </Button>
                  </div>
                ) : isLoading ? (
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
                      onClick={() => window.open('/api/prompt-library', '_blank')}
                      className="bg-primary-600 hover:bg-primary-700"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Create Prompt
                    </Button>
                  </div>
                ) : (
                  <div className="p-2 space-y-2">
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
                                <span 
                                  className="flex items-center gap-1" 
                                  title={`Used ${prompt.usageCount} time${prompt.usageCount === 1 ? '' : 's'}`}
                                >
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
        </div>
      </div>
    </DropdownMenuContent>
  </DropdownMenu>
);
}; 