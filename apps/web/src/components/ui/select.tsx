'use client';

import * as React from 'react';
import * as RadixSelect from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// A native <select>'s open dropdown is rendered by the OS/browser and can't
// be restyled with CSS — it always shows up with a light, off-theme look
// regardless of how the closed trigger is styled. This wraps Radix's
// unstyled Select primitive instead, fully themeable, while keeping the
// exact same call-site API as a native <select> (value/onChange + <option>
// children) so every existing usage (FiltersBar, admin pages, ...) works
// unchanged.
//
// Radix forbids an item value of "" (reserved for "no selection"), but this
// codebase's placeholder options ("All genres", "Any rating", ...) rely on
// value="". ALL_VALUE sidesteps that: it's swapped in for "" only at the
// Radix boundary, and swapped back to "" in the onChange callback, so
// callers never need to know about it.
const ALL_VALUE = '__all__';

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  onChange?: (event: { target: { value: string } }) => void;
}

export function Select({
  value,
  onChange,
  children,
  className,
  disabled,
  id,
}: SelectProps) {
  const options = React.Children.toArray(children).filter(
    (child): child is React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>> =>
      React.isValidElement(child) && child.type === 'option',
  );

  const radixValue = value === undefined || value === '' ? ALL_VALUE : String(value);

  return (
    <RadixSelect.Root
      value={radixValue}
      disabled={disabled}
      onValueChange={(next) =>
        onChange?.({ target: { value: next === ALL_VALUE ? '' : next } })
      }
    >
      <RadixSelect.Trigger
        id={id}
        className={cn(
          'flex h-10 items-center justify-between gap-2 rounded-md border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <RadixSelect.Value />
        <RadixSelect.Icon>
          <ChevronDown className="h-4 w-4 flex-shrink-0 text-neutral-400" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-72 overflow-hidden rounded-md border border-neutral-700 bg-neutral-900 text-sm text-neutral-100 shadow-xl"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((option) => {
              const optionValue =
                option.props.value === undefined || option.props.value === ''
                  ? ALL_VALUE
                  : String(option.props.value);
              return (
                <RadixSelect.Item
                  key={optionValue}
                  value={optionValue}
                  className="relative flex cursor-pointer select-none items-center rounded-sm py-2 pl-8 pr-3 outline-none data-[highlighted]:bg-neutral-800 data-[highlighted]:text-white data-[state=checked]:text-red-400"
                >
                  <RadixSelect.ItemIndicator className="absolute left-2 flex items-center">
                    <Check className="h-4 w-4" />
                  </RadixSelect.ItemIndicator>
                  <RadixSelect.ItemText>{option.props.children}</RadixSelect.ItemText>
                </RadixSelect.Item>
              );
            })}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
