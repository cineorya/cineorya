'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';

export function GenreBadges({ genreIds }: { genreIds: number[] }) {
  const genresQuery = useQuery({ queryKey: ['genres'], queryFn: api.getGenres });

  if (genreIds.length === 0) {
    return <p className="text-sm text-neutral-500">No favorite genres yet.</p>;
  }

  if (!genresQuery.data) {
    return null;
  }

  const allGenres = [...genresQuery.data.movie, ...genresQuery.data.tv];
  const names = genreIds.map((id) => {
    const genre = allGenres.find((g) => g.id === id);
    return genre ? { id, name: genre.name } : { id, name: `#${id}` };
  });

  return (
    <div className="flex flex-wrap gap-2">
      {names.map((genre) => (
        <Badge key={genre.id}>{genre.name}</Badge>
      ))}
    </div>
  );
}
