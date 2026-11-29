import { MovieCard as MovieCardType } from '@/types/catalog';
import { MovieCard } from './movie-card';
import { Skeleton } from './ui/skeleton';

export function CatalogGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function CatalogGrid({ cards }: { cards: MovieCardType[] }) {
  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <p className="text-neutral-400">No results match these filters.</p>
      </div>
    );
  }

  return (
    <div className="stagger grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {cards.map((card) => (
        <MovieCard key={`${card.mediaType}-${card.tmdbId}`} card={card} />
      ))}
    </div>
  );
}
