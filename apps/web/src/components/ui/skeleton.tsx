import { cn } from '@/lib/utils';

// Shimmer (a light band sweeping across) instead of a flat pulse — reads as
// "loading" much more clearly and feels less static.
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-shimmer rounded-md bg-[linear-gradient(110deg,#262626_8%,#3a3a3a_18%,#262626_33%)] bg-[length:200%_100%]',
        className,
      )}
    />
  );
}
