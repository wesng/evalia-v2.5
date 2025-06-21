'use client';

import { Button } from '@repo/design-system/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@repo/design-system/components/ui/dropdown-menu';
import { Library } from 'lucide-react';
import { useState } from 'react';
import { PromptLibraryDropdown } from './prompt-library-dropdown';

interface PromptLibraryButtonProps {
  onPromptSelect: (promptContent: string) => void;
  disabled?: boolean;
  size?: 'default' | 'sm' | 'lg' | 'icon';
  variant?: 'default' | 'outline' | 'ghost';
  className?: string;
}

export const PromptLibraryButton = ({
  onPromptSelect,
  disabled = false,
  size = 'icon',
  variant = 'outline',
  className,
}: PromptLibraryButtonProps) => {
  const [isOpen, setIsOpen] = useState(false);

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
        <PromptLibraryDropdown
          onPromptSelect={(promptContent: string) => {
            onPromptSelect(promptContent);
            setIsOpen(false);
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}; 