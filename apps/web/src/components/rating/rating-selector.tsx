import { cn } from '@/lib/utils';

const VALUES = Array.from({ length: 10 }, (_, i) => i + 1);

export function RatingSelector({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="w-16 flex-shrink-0 text-sm font-medium text-neutral-300">
        {label}
      </span>
      <div className="flex flex-wrap gap-1">
        {VALUES.map((n) => (
          <button
            key={n}
            type="button"
            disabled={disabled}
            onClick={() => onChange(n)}
            className={cn(
              'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-xs font-medium transition-colors',
              n === value
                ? 'bg-red-600 text-white'
                : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700 hover:text-white',
              disabled && 'cursor-not-allowed opacity-50',
            )}
            aria-pressed={n === value}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
