import { RatingSummary } from '@/types/ratings';

const CRITERIA: { key: keyof RatingSummary['criteria']; label: string }[] = [
  { key: 'plot', label: 'Plot' },
  { key: 'acting', label: 'Acting' },
  { key: 'visuals', label: 'Visuals' },
  { key: 'music', label: 'Music' },
  { key: 'overall', label: 'Overall' },
];

export function RatingBreakdown({ summary }: { summary: RatingSummary }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-5">
      <div>
        <p className="text-sm font-medium text-neutral-400">
          Cineorya Rating
        </p>
        {summary.count > 0 ? (
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">
              {summary.average.toFixed(1)}
            </span>
            <span className="text-neutral-500">/ 10</span>
          </div>
        ) : (
          <p className="text-lg text-neutral-500">No ratings yet</p>
        )}
        <p className="text-xs text-neutral-500">
          {summary.count} {summary.count === 1 ? 'rating' : 'ratings'}
        </p>
      </div>

      {summary.count > 0 && (
        <div className="flex flex-col gap-2 pt-2">
          {CRITERIA.map(({ key, label }) => (
            <div key={key} className="flex items-center gap-3 text-sm">
              <span className="w-16 flex-shrink-0 text-neutral-400">
                {label}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-800">
                <div
                  className="h-full rounded-full bg-red-600"
                  style={{ width: `${(summary.criteria[key] / 10) * 100}%` }}
                />
              </div>
              <span className="w-8 flex-shrink-0 text-right text-neutral-300">
                {summary.criteria[key].toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
