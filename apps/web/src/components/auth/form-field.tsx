import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function FormField({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-neutral-300">{label}</label>
      <Input
        {...props}
        className={cn(error && 'border-red-600 focus:ring-red-600')}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
