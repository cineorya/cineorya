import { User as UserIcon } from 'lucide-react';
import { ProfileMovieCard } from './profile-movie-card';
import { GenreBadges } from './genre-badges';
import { StatCard } from './stat-card';
import { RecentRatingsList } from './recent-ratings-list';
import { RecentlyWatchedList } from './recently-watched-list';
import {
  FavoriteMovieCard,
  ProfileStats,
  RecentRatingEntry,
  RecentlyWatchedEntry,
} from '@/types/profile';

function formatMemberSince(date: string): string {
  return new Date(date).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
  });
}

export function ProfileView({
  username,
  avatarUrl,
  createdAt,
  favoriteGenreIds,
  stats,
  favoriteMovies,
  recentRatings,
  recentlyWatched,
  headerActions,
}: {
  username: string;
  avatarUrl: string | null;
  createdAt: string;
  favoriteGenreIds: number[];
  stats: ProfileStats;
  favoriteMovies: FavoriteMovieCard[];
  recentRatings: RecentRatingEntry[];
  recentlyWatched: RecentlyWatchedEntry[];
  headerActions?: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <div className="flex h-24 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt={username}
              className="h-full w-full object-cover"
            />
          ) : (
            <UserIcon className="h-10 w-10 text-neutral-500" />
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">{username}</h1>
            <p className="text-sm text-neutral-500">
              Member since {formatMemberSince(createdAt)}
            </p>
          </div>
          {headerActions}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        <StatCard label="Ratings" value={stats.ratingsCount} />
        <StatCard
          label="Average Rating"
          value={stats.averageRating > 0 ? stats.averageRating.toFixed(1) : '—'}
        />
        <StatCard label="Watched" value={stats.watchedCount} />
        <StatCard label="Watching" value={stats.watchingCount} />
        <StatCard label="Watchlist" value={stats.plannedCount} />
        <StatCard label="Favorites" value={stats.favoriteMoviesCount} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-white">
          Favorite Genres
        </h2>
        <GenreBadges genreIds={favoriteGenreIds} />
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-white">
          Favorite Movies
        </h2>
        {favoriteMovies.length === 0 ? (
          <p className="text-sm text-neutral-500">No favorite movies yet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
            {favoriteMovies.map((movie) => (
              <ProfileMovieCard
                key={`${movie.mediaType}-${movie.tmdbId}`}
                tmdbId={movie.tmdbId}
                mediaType={movie.mediaType}
                title={movie.title}
                posterPath={movie.posterPath}
                releaseDate={movie.releaseDate}
              />
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Recent Ratings
          </h2>
          <RecentRatingsList ratings={recentRatings} />
        </section>

        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">
            Recently Watched
          </h2>
          <RecentlyWatchedList items={recentlyWatched} />
        </section>
      </div>
    </div>
  );
}
