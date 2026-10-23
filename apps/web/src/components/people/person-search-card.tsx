import Link from 'next/link';
import { User } from 'lucide-react';
import { PersonCard as PersonCardType } from '@/types/catalog';

export function PersonSearchCard({ person }: { person: PersonCardType }) {
  return (
    <Link
      href={`/people/${person.tmdbId}`}
      className="group flex w-full flex-col gap-2"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-800 ring-1 ring-white/5 transition group-hover:ring-red-500/60">
        {person.profilePath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={person.profilePath}
            alt={person.name}
            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-800">
            <User className="h-10 w-10 text-neutral-600" />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <p className="truncate text-sm font-medium text-neutral-100">
          {person.name}
        </p>
        {person.knownForDepartment && (
          <p className="text-xs text-neutral-400">{person.knownForDepartment}</p>
        )}
        {person.knownFor.length > 0 && (
          <p className="truncate text-xs text-neutral-500">
            {person.knownFor.join(', ')}
          </p>
        )}
      </div>
    </Link>
  );
}
