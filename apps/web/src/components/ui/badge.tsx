import { cn } from '@/lib/utils';
import * as React from 'react';

export function Badge({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-neutral-800 px-2.5 py-0.5 text-xs font-medium text-neutral-200',
        className,
      )}
      {...props}
    />
  );
}
