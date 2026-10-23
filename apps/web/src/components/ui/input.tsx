import { cn } from '@/lib/utils';
import * as React from 'react';

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        // A number input's up/down spin buttons are OS-rendered and can't
        // be restyled to match the dark theme — hide them instead (both the
        // WebKit pseudo-elements and Firefox's appearance keyword).
        'h-10 w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-red-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
      {...props}
    />
  );
}
