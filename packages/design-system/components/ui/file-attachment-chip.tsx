'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X, File, Loader2 } from 'lucide-react';

import { cn } from '../../lib/utils';
import { Button } from './button';

const fileAttachmentChipVariants = cva(
  'relative inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      status: {
        default: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        uploading: 'border-blue-200 bg-blue-50 text-blue-700',
        processing: 'border-gray-200 bg-gray-50 text-gray-700',
        ready: 'border-green-200 bg-green-50 text-green-700',
        error: 'border-red-200 bg-red-50 text-red-700',
      },
    },
    defaultVariants: {
      status: 'default',
    },
  }
);

const ProgressRing = ({ progress }: { progress: number }) => {
  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <svg className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2" style={{ left: '1.125rem', top: '50%' }}>
      <circle
        className="text-blue-100"
        strokeWidth="2"
        stroke="currentColor"
        fill="transparent"
        r={radius}
        cx="12"
        cy="12"
      />
      <circle
        className="text-blue-500"
        strokeWidth="2"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        stroke="currentColor"
        fill="transparent"
        r={radius}
        cx="12"
        cy="12"
        style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
      />
    </svg>
  );
};

export interface FileAttachmentChipProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof fileAttachmentChipVariants> {
  fileName: string;
  onRemove: () => void;
  progress?: number;
}

function FileAttachmentChip({
  className,
  status,
  fileName,
  onRemove,
  progress = 0,
  ...props
}: FileAttachmentChipProps) {
  const isUploading = status === 'uploading';
  const isProcessing = status === 'processing';
  const isInteractive = !isUploading && !isProcessing;

  const Icon = isProcessing ? Loader2 : File;

  return (
    <div
      className={cn(fileAttachmentChipVariants({ status }), className)}
      {...props}
    >
      <div className="relative flex items-center justify-center h-4 w-4">
        {isUploading ? (
          <>
            <File className="h-4 w-4 text-blue-400" />
            <ProgressRing progress={progress} />
          </>
        ) : (
          <Icon className={cn('h-4 w-4', isProcessing && 'animate-spin')} />
        )}
      </div>
      <span className="truncate" title={fileName}>{fileName}</span>
      {isInteractive && (
         <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 rounded-full"
            onClick={onRemove}
            aria-label={`Remove ${fileName}`}
        >
            <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

export { FileAttachmentChip, fileAttachmentChipVariants }; 