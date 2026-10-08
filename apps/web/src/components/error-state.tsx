import { AlertTriangle } from 'lucide-react';

export function ErrorState({
  message = 'Something went wrong while loading data.',
}: {
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/50 py-12 text-center">
      <AlertTriangle className="h-8 w-8 text-red-500" />
      <p className="text-sm text-neutral-400">{message}</p>
    </div>
  );
}
