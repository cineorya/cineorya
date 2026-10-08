import { Button } from './ui/button';

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const clampedTotal = Math.min(totalPages, 500); // TMDB caps pagination at 500

  return (
    <div className="flex items-center justify-center gap-4 py-6">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </Button>
      <span className="text-sm text-neutral-400">
        Page {page} of {clampedTotal}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= clampedTotal}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}
