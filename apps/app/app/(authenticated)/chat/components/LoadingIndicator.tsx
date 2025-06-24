import { cn } from '@repo/design-system/lib/utils';
import { Loader2, Server, UploadCloud } from 'lucide-react';

type LoadingType = 'sending' | 'uploading' | 'processing';

interface LoadingIndicatorProps {
  type: LoadingType;
  message: string;
  progress?: number;
  className?: string;
}

const iconMap: Record<LoadingType, React.ReactNode> = {
  sending: <Loader2 className="animate-spin text-blue-500" />,
  uploading: <UploadCloud className="text-blue-500" />,
  processing: <Server className="text-blue-500" />,
};

export const LoadingIndicator = ({
  type,
  message,
  progress,
  className,
}: LoadingIndicatorProps) => {
  const icon = iconMap[type];

  return (
    <div
      className={cn(
        'flex min-h-[80px] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed bg-gray-50 p-4 text-center',
        className,
      )}
    >
      <div className="mb-2">{icon}</div>
      <p className="text-sm font-semibold text-gray-700">{message}</p>
      {type === 'uploading' && progress !== undefined && (
        <div className="mt-2 w-full">
          <div className="h-2 w-full rounded-full bg-gray-200">
            <div
              className="h-2 rounded-full bg-blue-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-gray-500">{progress}% complete</p>
        </div>
      )}
    </div>
  );
}; 