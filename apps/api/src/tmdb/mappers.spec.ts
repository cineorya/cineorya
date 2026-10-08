import {
  toMovieCard,
  toMovieDetails,
  toSearchResultCard,
  toTvCard,
  toTvDetails,
} from './mappers';
import {
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbMultiSearchResult,
  TmdbTvDetails,
  TmdbTvSummary,
} from './types/tmdb-raw.types';

describe('tmdb mappers', () => {
  describe('toMovieCard', () => {
    it('normalizes a movie summary and builds full image URLs', () => {
      const movie: TmdbMovieSummary = {
        id: 42,
        title: 'Interstellar',
        overview: 'A space odyssey',
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        release_date: '2014-11-05',
        vote_average: 8.4,
      };

      expect(toMovieCard(movie)).toEqual({
        tmdbId: 42,
        mediaType: 'movie',
        title: 'Interstellar',
        overview: 'A space odyssey',
        posterPath: 'https://image.tmdb.org/t/p/w500/poster.jpg',
        backdropPath: 'https://image.tmdb.org/t/p/w1280/backdrop.jpg',
        releaseDate: '2014-11-05',
        rating: 8.4,
      });
    });

    it('returns null image URLs when TMDB has no image path', () => {
      const movie: TmdbMovieSummary = {
        id: 1,
        title: 'No Poster',
        poster_path: null,
        backdrop_path: null,
      };

      const card = toMovieCard(movie);
      expect(card.posterPath).toBeNull();
      expect(card.backdropPath).toBeNull();
      expect(card.rating).toBe(0);
      expect(card.overview).toBe('');
    });
  });

  describe('toTvCard', () => {
    it('maps TV-specific fields (name, first_air_date)', () => {
      const tv: TmdbTvSummary = {
        id: 7,
        name: 'Breaking Bad',
        poster_path: '/bb.jpg',
        backdrop_path: null,
        first_air_date: '2008-01-20',
        vote_average: 9.5,
      };

      const card = toTvCard(tv);
      expect(card.mediaType).toBe('tv');
      expect(card.title).toBe('Breaking Bad');
      expect(card.releaseDate).toBe('2008-01-20');
      expect(card.posterPath).toBe('https://image.tmdb.org/t/p/w500/bb.jpg');
    });
  });

  describe('toSearchResultCard', () => {
    it('maps a movie search result', () => {
      const result: TmdbMultiSearchResult = {
        id: 1,
        media_type: 'movie',
        title: 'Dune',
        poster_path: null,
        backdrop_path: null,
        release_date: '2021-10-22',
        vote_average: 8.0,
      };

      expect(toSearchResultCard(result)).toMatchObject({
        tmdbId: 1,
        mediaType: 'movie',
        title: 'Dune',
        releaseDate: '2021-10-22',
      });
    });

    it('maps a tv search result', () => {
      const result: TmdbMultiSearchResult = {
        id: 2,
        media_type: 'tv',
        name: 'The Wire',
        poster_path: null,
        backdrop_path: null,
        first_air_date: '2002-06-02',
      };

      expect(toSearchResultCard(result)).toMatchObject({
        tmdbId: 2,
        mediaType: 'tv',
        title: 'The Wire',
        releaseDate: '2002-06-02',
      });
    });

    it('filters out people by returning null', () => {
      const result: TmdbMultiSearchResult = {
        id: 3,
        media_type: 'person',
        name: 'Someone Famous',
        poster_path: null,
        backdrop_path: null,
      };

      expect(toSearchResultCard(result)).toBeNull();
    });
  });

  describe('toMovieDetails', () => {
    it('extracts director, cast and trailer from credits/videos', () => {
      const movie: TmdbMovieDetails = {
        id: 42,
        title: 'Interstellar',
        original_title: 'Interstellar',
        overview: 'A space odyssey',
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        release_date: '2014-11-05',
        runtime: 169,
        genres: [{ id: 878, name: 'Science Fiction' }],
        vote_average: 8.4,
        vote_count: 30000,
        production_countries: [{ iso_3166_1: 'US', name: 'United States' }],
        credits: {
          cast: [
            {
              id: 1,
              name: 'Matthew McConaughey',
              character: 'Cooper',
              profile_path: '/mm.jpg',
            },
          ],
          crew: [
            { id: 2, name: 'Christopher Nolan', job: 'Director' },
            { id: 3, name: 'Someone Else', job: 'Producer' },
          ],
        },
        videos: {
          results: [
            { key: 'abc123', site: 'YouTube', type: 'Trailer', official: true },
          ],
        },
      };

      const details = toMovieDetails(movie);
      expect(details.director).toEqual({ id: 2, name: 'Christopher Nolan' });
      expect(details.cast).toHaveLength(1);
      expect(details.cast[0]).toMatchObject({
        name: 'Matthew McConaughey',
        character: 'Cooper',
      });
      expect(details.trailerUrl).toBe(
        'https://www.youtube.com/watch?v=abc123',
      );
      expect(details.productionCountries).toEqual(['United States']);
    });

    it('handles missing credits/videos gracefully', () => {
      const movie: TmdbMovieDetails = {
        id: 1,
        title: 'Minimal',
        poster_path: null,
        backdrop_path: null,
      };

      const details = toMovieDetails(movie);
      expect(details.director).toBeNull();
      expect(details.cast).toEqual([]);
      expect(details.trailerUrl).toBeNull();
    });
  });

  describe('toTvDetails', () => {
    it('maps creators and season/episode counts', () => {
      const tv: TmdbTvDetails = {
        id: 7,
        name: 'Breaking Bad',
        poster_path: null,
        backdrop_path: null,
        first_air_date: '2008-01-20',
        number_of_seasons: 5,
        number_of_episodes: 62,
        genres: [{ id: 18, name: 'Drama' }],
        vote_average: 9.5,
        vote_count: 15000,
        created_by: [{ id: 9, name: 'Vince Gilligan' }],
      };

      const details = toTvDetails(tv);
      expect(details.numberOfSeasons).toBe(5);
      expect(details.numberOfEpisodes).toBe(62);
      expect(details.creators).toEqual([{ id: 9, name: 'Vince Gilligan' }]);
    });
  });
});
