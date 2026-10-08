import Link from 'next/link';

function getYear(date: string | null): string {
  if (!date) return '—';
  const year = new Date(date).getFullYear();
  return Number.isNaN(year) ? '—' : String(year);
}

export function ProfileMovieCard({
  tmdbId,
  mediaType,
  title,
  posterPath,
  releaseDate,
}: {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  releaseDate?: string | null;
}) {
  const href = `/${mediaType === 'MOVIE' ? 'movies' : 'tv'}/${tmdbId}`;

  return (
    <Link href={href} className="group flex w-full flex-col gap-1.5">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 ring-1 ring-white/5 transition group-hover:ring-red-500/60">
        {posterPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterPath}
            alt={title}
            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs text-neutral-500">
            {title}
          </div>
        )}
      </div>
      <p className="truncate text-sm font-medium text-neutral-100">{title}</p>
      {releaseDate !== undefined && (
        <p className="text-xs text-neutral-500">{getYear(releaseDate)}</p>
      )}
    </Link>
  );
}
