import type { Message as MessageType } from 'ai';
import { twMerge } from 'tailwind-merge';

type MessageProps = {
  data: MessageType;
};

export const Message = ({ data }: MessageProps) => (
  <div
    className={twMerge(
      'flex max-w-[80%] flex-col gap-2 rounded-xl px-4 py-2',
      data.role === 'user'
        ? 'self-end bg-foreground text-background'
        : 'self-start bg-muted'
    )}
  >
    <div className="whitespace-pre-wrap">{data.content}</div>
  </div>
);
