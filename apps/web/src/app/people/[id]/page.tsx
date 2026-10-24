'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { User } from 'lucide-react';
import { api } from '@/lib/api';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { FilmographyCard } from '@/components/people/filmography-card';
import { PersonCredits } from '@/types/catalog';

const BIOGRAPHY_COLLAPSE_LENGTH = 500;

function getAge(birthday: string | null, deathday: string | null): number | null {
  if (!birthday) return null;
  const start = new Date(birthday);
  const end = deathday ? new Date(deathday) : new Date();
  if (Number.isNaN(start.getTime())) return null;
  let age = end.getFullYear() - start.getFullYear();
  const monthDiff = end.getMonth() - start.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && end.getDate() < start.getDate())) {
    age -= 1;
  }
  return age;
}

function formatDate(date: string | null): string | null {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function Biography({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > BIOGRAPHY_COLLAPSE_LENGTH;
  const shown =
    isLong && !expanded ? `${text.slice(0, BIOGRAPHY_COLLAPSE_LENGTH).trimEnd()}…` : text;

  return (
    <div>
      <p className="max-w-3xl whitespace-pre-line break-words text-neutral-300">{shown}</p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-2 text-sm font-medium text-red-400 hover:text-red-300"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}

function FilmographyRow({
  title,
  credits,
}: {
  title: string;
  credits: PersonCredits;
}) {
  if (credits.acting.length === 0 && credits.crew.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      {credits.acting.length > 0 && (
        <div className="flex flex-col gap-3">
          {credits.crew.length > 0 && (
            <h3 className="text-sm font-medium uppercase tracking-wide text-neutral-500">
              Acting
            </h3>
          )}
          <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
            {credits.acting.map((item, index) => (
              // TMDB can genuinely list the same title twice in one
              // person's cast credits (e.g. two separate talk-show
              // appearances with different characters/credit ids) — the
              // index keeps the key unique even then.
              <FilmographyCard
                key={`acting-${index}-${item.mediaType}-${item.tmdbId}`}
                card={item}
                subtitle={item.character}
              />
            ))}
          </div>
        </div>
      )}
      {credits.crew.length > 0 && (
        <div className="flex flex-col gap-3">
          {credits.acting.length > 0 && (
            <h3 className="text-sm font-medium uppercase tracking-wide text-neutral-500">
              Crew
            </h3>
          )}
          <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
            {credits.crew.map((item, index) => (
              <FilmographyCard
                key={`crew-${index}-${item.mediaType}-${item.tmdbId}-${item.job}`}
                card={item}
                subtitle={item.job}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PersonDetailsPage() {
  const params = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['person', params.id],
    queryFn: () => api.getPersonDetails(params.id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row">
          <Skeleton className="aspect-[2/3] w-40 flex-shrink-0 sm:w-56" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-1/4" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <ErrorState message="Failed to load this person." />
      </div>
    );
  }

  const age = getAge(data.birthday, data.deathday);
  const birthday = formatDate(data.birthday);
  const deathday = formatDate(data.deathday);

  return (
    <div>
      <div className="mx-auto mt-8 flex max-w-5xl flex-col gap-6 px-4 sm:flex-row sm:px-6">
        <div className="aspect-[2/3] w-40 flex-shrink-0 overflow-hidden rounded-lg bg-neutral-800 shadow-xl ring-1 ring-white/10 sm:w-56">
          {data.profilePath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.profilePath}
              alt={data.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <User className="h-16 w-16 text-neutral-600" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4 pt-2">
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {data.name}
            </h1>
            {data.knownForDepartment && (
              <p className="text-sm text-neutral-500">
                {data.knownForDepartment}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1 text-sm text-neutral-400">
            {birthday && (
              <p>
                <span className="text-neutral-500">
                  {data.deathday ? 'Born: ' : 'Birthday: '}
                </span>
                {birthday}
                {age !== null && !data.deathday && ` (${age} years old)`}
              </p>
            )}
            {deathday && (
              <p>
                <span className="text-neutral-500">Died: </span>
                {deathday}
                {age !== null && ` (aged ${age})`}
              </p>
            )}
            {data.placeOfBirth && (
              <p>
                <span className="text-neutral-500">Place of birth: </span>
                {data.placeOfBirth}
              </p>
            )}
          </div>

          {data.biography && <Biography text={data.biography} />}
        </div>
      </div>

      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
        {data.knownFor.length > 0 && (
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold text-white">Known For</h2>
            <div className="flex gap-4 overflow-x-auto px-1 pb-6 pt-1">
              {data.knownFor.map((card) => (
                <FilmographyCard
                  key={`known-for-${card.mediaType}-${card.tmdbId}`}
                  card={card}
                />
              ))}
            </div>
          </div>
        )}

        <FilmographyRow title="Movies" credits={data.movieCredits} />
        <FilmographyRow title="TV Shows" credits={data.tvCredits} />
      </div>
    </div>
  );
}
