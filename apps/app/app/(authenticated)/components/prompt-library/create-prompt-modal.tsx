'use client';

import { Badge } from '@repo/design-system/components/ui/badge';
import { Button } from '@repo/design-system/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/design-system/components/ui/dialog';
import { Input } from '@repo/design-system/components/ui/input';
import { Label } from '@repo/design-system/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/design-system/components/ui/select';
import { Separator } from '@repo/design-system/components/ui/separator';
import { Textarea } from '@repo/design-system/components/ui/textarea';
import { cn } from '@repo/design-system/lib/utils';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Eye,
  FileText,
  Plus,
  Shield,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';

interface CreatePromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (promptData: {
    title: string;
    content: string;
    category: string;
    scope: 'PERSONAL' | 'COMPANY';
    description?: string;
    tags?: string[];
  }) => Promise<void>;
  availableCategories: string[];
}

const CATEGORY_OPTIONS = [
  { value: 'DPA', label: 'Data Processing Agreement', icon: Shield },
  { value: 'SOC2', label: 'SOC2 Compliance', icon: FileText },
  { value: 'TERMS_OF_SERVICE', label: 'Terms of Service', icon: BookOpen },
  { value: 'PRIVACY_POLICY', label: 'Privacy Policy', icon: Eye },
  { value: 'COMPLIANCE', label: 'Compliance Review', icon: AlertTriangle },
  { value: 'RISK_ASSESSMENT', label: 'Risk Assessment', icon: Zap },
  { value: 'CONTRACT_REVIEW', label: 'Contract Review', icon: FileText },
  { value: 'VENDOR_ASSESSMENT', label: 'Vendor Assessment', icon: Building2 },
  { value: 'SECURITY_AUDIT', label: 'Security Audit', icon: Shield },
  { value: 'GENERAL', label: 'General', icon: Sparkles },
];

const SCOPE_OPTIONS = [
  {
    value: 'PERSONAL' as const,
    label: 'Only me',
    description: 'Private to your account',
    icon: User,
  },
  {
    value: 'COMPANY' as const,
    label: 'Share with my company',
    description: 'Available to your organization',
    icon: Building2,
  },
];

export const CreatePromptModal = ({
  isOpen,
  onClose,
  onSubmit,
  availableCategories,
}: CreatePromptModalProps) => {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category: '',
    scope: 'PERSONAL' as 'PERSONAL' | 'COMPANY',
    description: '',
    tags: [] as string[],
  });
  const [newTag, setNewTag] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.length < 3) {
      newErrors.title = 'Title must be at least 3 characters';
    } else if (formData.title.length > 200) {
      newErrors.title = 'Title must be less than 200 characters';
    }

    if (!formData.content.trim()) {
      newErrors.content = 'Prompt content is required';
    } else if (formData.content.length < 10) {
      newErrors.content = 'Content must be at least 10 characters';
    } else if (formData.content.length > 5000) {
      newErrors.content = 'Content must be less than 5000 characters';
    }

    if (!formData.category) {
      newErrors.category = 'Category is required';
    }

    if (formData.description && formData.description.length > 1000) {
      newErrors.description = 'Description must be less than 1000 characters';
    }

    if (formData.tags.length > 10) {
      newErrors.tags = 'Maximum 10 tags allowed';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit({
        title: formData.title.trim(),
        content: formData.content.trim(),
        category: formData.category,
        scope: formData.scope,
        description: formData.description.trim() || undefined,
        tags: formData.tags.length > 0 ? formData.tags : undefined,
      });

      // Reset form
      setFormData({
        title: '',
        content: '',
        category: '',
        scope: 'PERSONAL',
        description: '',
        tags: [],
      });
      setNewTag('');
      setErrors({});
      onClose();
    } catch (_error) {
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddTag = () => {
    const tag = newTag.trim().toLowerCase();
    if (tag && !formData.tags.includes(tag) && formData.tags.length < 10) {
      setFormData((prev) => ({ ...prev, tags: [...prev.tags, tag] }));
      setNewTag('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((tag) => tag !== tagToRemove),
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600">
              <Plus className="h-4 w-4 text-white" />
            </div>
            Create New Prompt
          </DialogTitle>
          <DialogDescription>
            Create a reusable prompt for document analysis and compliance
            reviews.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title" className="font-medium text-sm">
              Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="e.g., Ensure Privacy Compliance"
              className={cn(
                errors.title && 'border-red-500 focus:border-red-500'
              )}
            />
            {errors.title && (
              <p className="text-red-600 text-sm">{errors.title}</p>
            )}
          </div>

          {/* Content */}
          <div className="space-y-2">
            <Label htmlFor="content" className="font-medium text-sm">
              Prompt Content <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="content"
              value={formData.content}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="e.g., Analyze this DPA and highlight any clauses that do not meet GDPR or CCPA standards..."
              rows={6}
              className={cn(
                errors.content && 'border-red-500 focus:border-red-500'
              )}
            />
            <div className="flex justify-between text-neutral-500 text-xs">
              <span>
                {errors.content && (
                  <span className="text-red-600">{errors.content}</span>
                )}
              </span>
              <span>{formData.content.length}/5000</span>
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label htmlFor="category" className="font-medium text-sm">
              Category <span className="text-red-500">*</span>
            </Label>
            <Select
              value={formData.category}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, category: value }))
              }
            >
              <SelectTrigger
                className={cn(errors.category && 'border-red-500')}
              >
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map((option) => {
                  const IconComponent = option.icon;
                  return (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex items-center gap-2">
                        <IconComponent className="h-4 w-4" />
                        {option.label}
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {errors.category && (
              <p className="text-red-600 text-sm">{errors.category}</p>
            )}
          </div>

          {/* Scope */}
          <div className="space-y-3">
            <Label className="font-medium text-sm">
              Visibility <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {SCOPE_OPTIONS.map((option) => {
                const IconComponent = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, scope: option.value }))
                    }
                    className={cn(
                      'rounded-lg border-2 p-4 text-left transition-all',
                      formData.scope === option.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-neutral-200 bg-white hover:border-neutral-300'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'mt-1 flex h-8 w-8 items-center justify-center rounded-lg',
                          formData.scope === option.value
                            ? 'bg-primary-600 text-white'
                            : 'bg-neutral-100 text-neutral-600'
                        )}
                      >
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="font-medium text-neutral-900">
                          {option.label}
                        </h4>
                        <p className="text-neutral-600 text-sm">
                          {option.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description" className="font-medium text-sm">
              Description (Optional)
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Brief description of what this prompt does..."
              rows={3}
              className={cn(
                errors.description && 'border-red-500 focus:border-red-500'
              )}
            />
            <div className="flex justify-between text-neutral-500 text-xs">
              <span>
                {errors.description && (
                  <span className="text-red-600">{errors.description}</span>
                )}
              </span>
              <span>{formData.description.length}/1000</span>
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-3">
            <Label className="font-medium text-sm">Tags (Optional)</Label>

            {/* Add Tag Input */}
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Add a tag..."
                className="flex-1"
                maxLength={50}
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleAddTag}
                disabled={
                  !newTag.trim() ||
                  formData.tags.includes(newTag.trim().toLowerCase()) ||
                  formData.tags.length >= 10
                }
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {/* Tags Display */}
            {formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="flex items-center gap-1 px-3 py-1"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {errors.tags && (
              <p className="text-red-600 text-sm">{errors.tags}</p>
            )}

            <p className="text-neutral-500 text-xs">
              {formData.tags.length}/10 tags
            </p>
          </div>

          <Separator />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-primary-600 hover:bg-primary-700"
            >
              {isSubmitting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Prompt
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
