'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import * as React from 'react';

const baseInput =
  // A number input's up/down spin buttons are OS-rendered and can't
  // be restyled to match the dark theme — hide them instead (both the
  // WebKit pseudo-elements and Firefox's appearance keyword).
  'h-10 w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-red-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

export function Input({
  className,
  type,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  if (type === 'password') {
    return <PasswordInput className={className} {...props} />;
  }
  return <input type={type} className={cn(baseInput, className)} {...props} />;
}

/**
 * Password field with a show/hide ("eye") toggle so people can check what
 * they typed. The toggle is a real <button type="button"> (never submits the
 * form), is keyboard-reachable, and announces its state to screen readers.
 */
function PasswordInput({
  className,
  disabled,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="relative w-full">
      <input
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        // Don't let browsers offer to save/autofill into the plain-text state.
        autoCapitalize="off"
        spellCheck={false}
        className={cn(baseInput, 'pr-10', className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-neutral-500 transition-colors hover:text-neutral-200 focus-visible:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-500 disabled:pointer-events-none"
      >
        <Icon className="h-4 w-4" />
      </button>
    </div>
  );
}
