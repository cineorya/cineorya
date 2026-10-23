import { MovieCard as MovieCardType } from '@/types/catalog';
import { MovieCard } from './movie-card';
import { Skeleton } from './ui/skeleton';

export function MovieRowSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex w-40 flex-shrink-0 flex-col gap-2 sm:w-48">
          <Skeleton className="aspect-[2/3] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function MovieRow({
  title,
  cards,
}: {
  title: string;
  cards: MovieCardType[];
}) {
  if (cards.length === 0) {
    return (
      <section>
        <h2 className="mb-4 text-xl font-semibold text-white">{title}</h2>
        <p className="text-sm text-neutral-500">Nothing to show yet.</p>
      </section>
    );
  }

  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold text-white">{title}</h2>
      <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
        {cards.map((card) => (
          <MovieCard
            key={`${card.mediaType}-${card.tmdbId}`}
            card={card}
            className="w-40 flex-shrink-0 sm:w-48"
          />
        ))}
      </div>
    </section>
  );
}
