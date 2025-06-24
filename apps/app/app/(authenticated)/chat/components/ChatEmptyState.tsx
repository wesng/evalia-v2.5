import { Button } from '@repo/design-system/components/ui/button';
import { Lightbulb } from 'lucide-react';

const prompts = [
  'Summarize the key findings in this document',
  'What are the main risks identified?',
  'Draft an email to the vendor about these concerns',
  'Compare the terms to our standard agreement',
];

interface ChatEmptyStateProps {
  onPromptSelect: (prompt: string) => void;
}

export function ChatEmptyState({ onPromptSelect }: ChatEmptyStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="mx-auto w-full max-w-2xl text-center">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary-100">
          <Lightbulb className="h-6 w-6 text-primary-600" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Unlock Document Insights
        </h2>
        <p className="mt-2 text-base text-muted-foreground">
          Start by asking a question, or try one of these common prompts.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {prompts.map((prompt) => (
            <Button
              key={prompt}
              variant="outline"
              className="h-auto justify-start p-4 text-left"
              onClick={() => onPromptSelect(prompt)}
            >
              {prompt}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
} 