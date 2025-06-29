'use client';

import {
  AlertTriangle,
  BookOpen,
  Building2,
  Eye,
  FileText,
  Library,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  User,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@repo/design-system/components/ui/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@repo/design-system/components/ui/drawer';
import { Input } from '@repo/design-system/components/ui/input';
import { ScrollArea } from '@repo/design-system/components/ui/scroll-area';
import { Separator } from '@repo/design-system/components/ui/separator';
import { Skeleton } from '@repo/design-system/components/ui/skeleton';
import { useMediaQuery } from '@repo/design-system/hooks/use-media-query';
import { cn } from '@repo/design-system/lib/utils';

import { CreatePromptModal } from './create-prompt-modal';
import { usePromptLibrary } from './hooks/use-prompt-library';

// Types - Updated to match database schema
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

// Category mapping with proper icons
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

const CATEGORY_LABELS: Record<string, string> = {
  DPA: 'Data Processing',
  SOC2: 'SOC2 Compliance',
  TERMS_OF_SERVICE: 'Terms of Service',
  PRIVACY_POLICY: 'Privacy Policy',
  COMPLIANCE: 'Compliance',
  RISK_ASSESSMENT: 'Risk Assessment',
  CONTRACT_REVIEW: 'Contract Review',
  VENDOR_ASSESSMENT: 'Vendor Assessment',
  SECURITY_AUDIT: 'Security Audit',
  GENERAL: 'General',
};

const SIDEBAR_NAV = [
  {
    id: 'all',
    title: 'All Prompts',
    icon: Library,
    description: 'Browse all available prompts',
    scope: 'ALL' as FilterScope,
  },
  {
    id: 'evalia',
    title: 'Evalia Templates',
    icon: Sparkles,
    description: 'Platform-provided prompts',
    scope: 'EVALIA' as FilterScope,
  },
  {
    id: 'company',
    title: 'Company',
    icon: Building2,
    description: 'Organization-wide prompts',
    scope: 'COMPANY' as FilterScope,
  },
  {
    id: 'personal',
    title: 'Personal',
    icon: User,
    description: 'Your private prompts',
    scope: 'PERSONAL' as FilterScope,
  },
];

// Main Component
export const SimplePromptLibrary = ({
  onPromptSelect,
  ...props
}: {
  onPromptSelect: (prompt: string) => void;
  disabled?: boolean;
  size?: any;
  variant?: any;
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const Component = isDesktop ? Dialog : Drawer;
  const Trigger = isDesktop ? DialogTrigger : DrawerTrigger;
  const Content = isDesktop ? DialogContent : DrawerContent;

  return (
    <Component open={open} onOpenChange={setOpen}>
      <Trigger asChild>
        <Button {...props} type="button" aria-label="Open prompt library">
          <Library className="h-4 w-4" />
          {props.size !== 'icon' && (
            <span className="ml-2">Prompt Library</span>
          )}
        </Button>
      </Trigger>
      <Content
        className={cn('max-w-5xl gap-0 p-0', isDesktop && 'min-w-[800px]')}
      >
        <PromptContent
          onPromptSelect={onPromptSelect}
          onOpenChange={setOpen}
          isDesktop={isDesktop}
        />
      </Content>
    </Component>
  );
};

// Content Component
const PromptContent = ({
  onPromptSelect,
  onOpenChange,
  isDesktop,
}: {
  onPromptSelect: (p: string) => void;
  onOpenChange: (open: boolean) => void;
  isDesktop: boolean;
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeScope, setActiveScope] = useState<FilterScope>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const {
    prompts,
    isLoading,
    error,
    fetchPrompts,
    createPrompt,
    trackPromptUsage,
    fetchPromptContent,
  } = usePromptLibrary();

  // Fetch prompts when component mounts or filters change
  useEffect(() => {
    const params = {
      scope: activeScope === 'ALL' ? undefined : activeScope,
      search: searchQuery || undefined,
      limit: 50,
    };

    fetchPrompts(params);
  }, [activeScope, searchQuery, fetchPrompts]);

  const handleSelectPrompt = useCallback(
    async (prompt: PromptLibrary) => {
      try {
        let promptContent = prompt.content;

        // If content is missing, fetch it from the individual prompt endpoint
        if (
          !promptContent ||
          typeof promptContent !== 'string' ||
          !promptContent.trim()
        ) {
          try {
            const fullPrompt = await fetchPromptContent(prompt.id);
            promptContent = fullPrompt.content;
          } catch (_fetchError) {
            toast.error('Failed to load prompt content. Please try again.');
            return;
          }
        }

        // Final validation after potential fetch
        if (
          !promptContent ||
          typeof promptContent !== 'string' ||
          !promptContent.trim()
        ) {
          toast.error('This prompt has no content. Please contact support.');
          return;
        }

        const trimmedContent = promptContent.trim();

        // Apply prompt immediately - don't wait for usage tracking
        onPromptSelect(trimmedContent);
        onOpenChange(false);

        // Show success toast first
        toast.success(`Prompt "${prompt.title}" applied successfully`);

        // Track usage analytics in background (non-blocking)
        // If this fails, it shouldn't affect the user experience
        trackPromptUsage(prompt.id).catch((_error) => {
          // Don't show error toast for analytics failures
        });
      } catch (_error) {
        toast.error('Failed to apply prompt. Please try again.');
      }
    },
    [onPromptSelect, onOpenChange, trackPromptUsage, fetchPromptContent]
  );

  // Group prompts by scope/category for better organization
  const groupedPrompts = useMemo(() => {
    const groups: Record<string, PromptLibrary[]> = {};

    if (activeScope === 'ALL') {
      // Group by scope when showing all
      const evalia = prompts.filter((p) => p.scope === 'EVALIA');
      const company = prompts.filter((p) => p.scope === 'COMPANY');
      const personal = prompts.filter((p) => p.scope === 'PERSONAL');

      if (evalia.length > 0) {
        groups['✨ Evalia Templates'] = evalia;
      }
      if (company.length > 0) {
        groups['🏢 Company Prompts'] = company;
      }
      if (personal.length > 0) {
        groups['👤 Personal Prompts'] = personal;
      }
    } else {
      // Group by category when filtered by scope
      const categories = prompts.reduce(
        (acc, prompt) => {
          const category = CATEGORY_LABELS[prompt.category] || prompt.category;
          if (!acc[category]) {
            acc[category] = [];
          }
          acc[category].push(prompt);
          return acc;
        },
        {} as Record<string, PromptLibrary[]>
      );

      Object.assign(groups, categories);
    }

    return groups;
  }, [prompts, activeScope]);

  // Handle create prompt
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
      const params = {
        scope: activeScope === 'ALL' ? undefined : activeScope,
        search: searchQuery || undefined,
        limit: 50,
      };
      fetchPrompts(params);
    } catch (_error) {
      toast.error('Failed to create prompt. Please try again.');
    }
  };

  // Get available categories from current prompts
  const availableCategories = useMemo(() => {
    const categories = new Set(prompts.map((prompt) => prompt.category));
    return Array.from(categories).sort();
  }, [prompts]);

  const PromptCard = ({ prompt }: { prompt: PromptLibrary }) => {
    const CategoryIcon = CATEGORY_ICONS[prompt.category] || Sparkles;
    const isPopular = prompt.usageCount > 10;

    return (
      <div
        className="group cursor-pointer rounded-xl border border-border/60 bg-card p-5 transition-all duration-200 hover:border-border hover:shadow-black/5 hover:shadow-md"
        onClick={() => handleSelectPrompt(prompt)}
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/20 ring-1 ring-primary/20">
            <CategoryIcon className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-foreground leading-tight transition-colors group-hover:text-primary">
                    {prompt.title}
                  </h4>
                  {isPopular && (
                    <Star className="h-4 w-4 shrink-0 fill-yellow-400 text-yellow-400" />
                  )}
                </div>
                {prompt.description && (
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {prompt.description}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge
                  variant={prompt.scope === 'EVALIA' ? 'default' : 'secondary'}
                  className="font-normal text-xs"
                >
                  {prompt.scope === 'EVALIA'
                    ? 'Template'
                    : prompt.scope.toLowerCase()}
                </Badge>
                {prompt.usageCount > 0 && (
                  <span className="text-muted-foreground text-xs">
                    Used {prompt.usageCount} times
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {prompt.tags.slice(0, 3).map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="font-normal text-xs"
                >
                  {tag}
                </Badge>
              ))}
              <Badge
                variant="outline"
                className="font-normal text-xs capitalize"
              >
                {CATEGORY_LABELS[prompt.category] || prompt.category}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const PromptList = ({ prompts }: { prompts: PromptLibrary[] }) => (
    <div className="space-y-3">
      {prompts.map((prompt) => (
        <PromptCard key={prompt.id} prompt={prompt} />
      ))}
    </div>
  );

  const LoadingSkeleton = () => (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border/60 bg-card p-5">
          <div className="flex items-start gap-4">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <div className="space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-5 w-20" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  if (isDesktop) {
    return (
      <>
        <div className="grid h-[90vh] grid-cols-[300px_1fr] overflow-hidden">
          {/* Enhanced Left Sidebar */}
          <div className="flex flex-col border-border/60 border-r bg-muted/30">
            {/* Header */}
            <div className="border-border/60 border-b p-6">
              <DialogHeader className="space-y-2">
                <DialogTitle className="flex items-center font-bold text-xl">
                  <div className="mr-3 flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                    <Library className="h-4 w-4 text-primary" />
                  </div>
                  Prompt Library
                </DialogTitle>
                <p className="text-muted-foreground text-sm">
                  Choose from templates or create your own
                </p>
              </DialogHeader>
            </div>

            {/* Navigation */}
            <div className="flex-1 p-6">
              <nav className="space-y-2">
                {SIDEBAR_NAV.map((item) => {
                  const isActive = activeScope === item.scope;
                  return (
                    <Button
                      key={item.id}
                      variant="ghost"
                      className={cn(
                        'h-auto w-full justify-start p-3 font-medium transition-all',
                        isActive &&
                          'border border-primary/20 bg-primary/10 text-primary'
                      )}
                      onClick={() => setActiveScope(item.scope)}
                    >
                      <item.icon className="mr-3 h-4 w-4" />
                      <div className="text-left">
                        <div className="font-medium">{item.title}</div>
                        <div className="text-muted-foreground text-xs">
                          {item.description}
                        </div>
                      </div>
                    </Button>
                  );
                })}
              </nav>
            </div>

            {/* Prominent CTA */}
            <div className="border-border/60 border-t p-6">
              <Button
                className="h-12 w-full font-medium text-sm shadow-sm"
                size="lg"
                onClick={() => setIsCreateModalOpen(true)}
              >
                <Plus className="mr-2 h-4 w-4" />
                Create New Prompt
              </Button>
            </div>
          </div>

          {/* Enhanced Right Content */}
          <div className="flex flex-col overflow-hidden">
            {/* Search Header */}
            <div className="border-border/60 border-b bg-background/95 p-6 backdrop-blur">
              <div className="space-y-3">
                <div className="relative">
                  <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search prompts by name, description, or tags..."
                    className="h-11 pl-10 text-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                {searchQuery && !isLoading && (
                  <p className="text-muted-foreground text-sm">
                    {prompts.length} prompt{prompts.length !== 1 ? 's' : ''}{' '}
                    found
                  </p>
                )}
                {isLoading && (
                  <p className="text-muted-foreground text-sm">
                    Searching prompts...
                  </p>
                )}
              </div>
            </div>

            {/* Content Area */}
            <ScrollArea className="flex-1 overflow-auto">
              <div className="space-y-6 p-6">
                {error ? (
                  <div className="flex h-full min-h-[400px] flex-col items-center justify-center space-y-4 text-center">
                    <div className="rounded-full bg-red-100 p-6">
                      <AlertTriangle className="h-8 w-8 text-red-600" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg">
                        Failed to load prompts
                      </h3>
                      <p className="max-w-sm text-muted-foreground text-sm">
                        {error}
                      </p>
                      <Button
                        variant="outline"
                        onClick={() =>
                          fetchPrompts({
                            scope:
                              activeScope === 'ALL' ? undefined : activeScope,
                            limit: 50,
                          })
                        }
                        className="mt-4"
                      >
                        Try Again
                      </Button>
                    </div>
                  </div>
                ) : isLoading ? (
                  <div className="space-y-8">
                    <div>
                      <Skeleton className="mb-4 h-6 w-32" />
                      <LoadingSkeleton />
                    </div>
                  </div>
                ) : Object.keys(groupedPrompts).length > 0 ? (
                  <>
                    {Object.entries(groupedPrompts).map(
                      ([group, prompts]) =>
                        prompts.length > 0 && (
                          <div key={group} className="space-y-4">
                            <div className="sticky top-0 mb-4 border-border/20 border-b bg-background/95 pb-2 backdrop-blur-sm">
                              <h3 className="font-semibold text-foreground text-lg">
                                {group}
                              </h3>
                              <Separator className="mt-2 w-16" />
                            </div>
                            <PromptList prompts={prompts} />
                          </div>
                        )
                    )}
                  </>
                ) : (
                  <div className="flex h-full min-h-[400px] flex-col items-center justify-center space-y-4 text-center">
                    <div className="rounded-full bg-muted/50 p-6">
                      <Search className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-semibold text-lg">
                        No prompts found
                      </h3>
                      <p className="max-w-sm text-muted-foreground text-sm">
                        {searchQuery
                          ? 'Try adjusting your search terms or browse different categories'
                          : 'Start by creating your first prompt or browse templates'}
                      </p>
                      <Button
                        variant="default"
                        onClick={() => setIsCreateModalOpen(true)}
                        className="mt-4"
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Create Your First Prompt
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        {/* Create Prompt Modal */}
        <CreatePromptModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreatePrompt}
          availableCategories={availableCategories}
        />
      </>
    );
  }

  // Enhanced Mobile Drawer Layout
  return (
    <>
      <div className="flex h-full max-h-[85vh] flex-col">
        {/* Mobile Header */}
        <div className="border-border/60 border-b bg-muted/30">
          <DrawerHeader className="p-6 text-left">
            <DrawerTitle className="flex items-center font-bold text-xl">
              <div className="mr-3 flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
                <Library className="h-4 w-4 text-primary" />
              </div>
              Prompt Library
            </DrawerTitle>
          </DrawerHeader>
        </div>

        {/* Mobile Search */}
        <div className="border-border/60 border-b p-4">
          <div className="relative">
            <Search className="-translate-y-1/2 absolute top-1/2 left-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search prompts..."
              className="h-11 pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Mobile Navigation Tabs */}
        <div className="border-border/60 border-b bg-muted/20">
          <div className="overflow-x-auto">
            <div className="flex min-w-max gap-2 p-2">
              {SIDEBAR_NAV.map((item) => {
                const isActive = activeScope === item.scope;
                return (
                  <Button
                    key={item.id}
                    variant={isActive ? 'default' : 'ghost'}
                    size="sm"
                    className="h-9 shrink-0"
                    onClick={() => setActiveScope(item.scope)}
                  >
                    <item.icon className="mr-2 h-4 w-4" />
                    {item.title}
                  </Button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Content */}
        <ScrollArea className="flex-1 overflow-auto">
          <div className="space-y-4 p-4">
            {error ? (
              <div className="flex h-64 flex-col items-center justify-center space-y-4 text-center">
                <div className="rounded-full bg-red-100 p-4">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold">Failed to load prompts</h3>
                  <p className="text-muted-foreground text-sm">{error}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      fetchPrompts({
                        scope: activeScope === 'ALL' ? undefined : activeScope,
                        limit: 50,
                      })
                    }
                    className="mt-2"
                  >
                    Try Again
                  </Button>
                </div>
              </div>
            ) : isLoading ? (
              <LoadingSkeleton />
            ) : prompts.length > 0 ? (
              <div className="space-y-4">
                <PromptList prompts={prompts} />
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center space-y-4 text-center">
                <div className="rounded-full bg-muted/50 p-4">
                  <Search className="h-6 w-6 text-muted-foreground" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-semibold">No prompts found</h3>
                  <p className="text-muted-foreground text-sm">
                    {searchQuery
                      ? 'Try adjusting your search'
                      : 'Create your first prompt'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Mobile CTA */}
        <div className="border-border/60 border-t bg-muted/20 p-4">
          <Button
            className="h-12 w-full font-medium text-sm"
            onClick={() => setIsCreateModalOpen(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create New Prompt
          </Button>
        </div>
      </div>

      {/* Create Prompt Modal */}
      <CreatePromptModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreatePrompt}
        availableCategories={availableCategories}
      />
    </>
  );
};
