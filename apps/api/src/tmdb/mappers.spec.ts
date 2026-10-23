import {
  toMovieCard,
  toMovieDetails,
  toPersonDetails,
  toPersonSearchCard,
  toSearchResultCard,
  toTvCard,
  toTvDetails,
} from './mappers';
import {
  TmdbMovieDetails,
  TmdbMovieSummary,
  TmdbMultiSearchResult,
  TmdbPersonDetails,
  TmdbPersonSearchResult,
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

  describe('toPersonDetails', () => {
    const buildPerson = (
      overrides: Partial<TmdbPersonDetails> = {},
    ): TmdbPersonDetails => ({
      id: 525,
      name: 'Christopher Nolan',
      profile_path: '/nolan.jpg',
      biography: '  A British-American filmmaker.  ',
      birthday: '1970-07-30',
      deathday: null,
      place_of_birth: 'London, UK',
      known_for_department: 'Directing',
      popularity: 25.4,
      movie_credits: {
        cast: [
          {
            id: 1,
            title: 'Following',
            character: 'Cameo',
            poster_path: null,
            backdrop_path: null,
            release_date: '1998-11-01',
            vote_average: 7.0,
            vote_count: 100,
          },
        ],
        crew: [
          {
            id: 2,
            title: 'Interstellar',
            job: 'Director',
            poster_path: '/interstellar.jpg',
            backdrop_path: null,
            release_date: '2014-11-05',
            vote_average: 8.4,
            vote_count: 30000,
          },
          {
            id: 3,
            title: 'Inception',
            job: 'Writer',
            poster_path: null,
            backdrop_path: null,
            release_date: '2010-07-15',
            vote_average: 8.3,
            vote_count: 32000,
          },
        ],
      },
      tv_credits: {
        cast: [],
        crew: [],
      },
      ...overrides,
    });

    it('normalizes bio fields and builds a large profile image URL', () => {
      const details = toPersonDetails(buildPerson());

      expect(details).toMatchObject({
        tmdbId: 525,
        name: 'Christopher Nolan',
        profilePath: 'https://image.tmdb.org/t/p/h632/nolan.jpg',
        biography: 'A British-American filmmaker.',
        birthday: '1970-07-30',
        deathday: null,
        placeOfBirth: 'London, UK',
        knownForDepartment: 'Directing',
        popularity: 25.4,
      });
    });

    it('separates acting from crew credits and keeps job/character distinct', () => {
      const details = toPersonDetails(buildPerson());

      expect(details.movieCredits.acting).toHaveLength(1);
      expect(details.movieCredits.acting[0]).toMatchObject({
        title: 'Following',
        character: 'Cameo',
        job: null,
      });
      expect(details.movieCredits.crew).toHaveLength(2);
      expect(details.movieCredits.crew[0]).toMatchObject({
        title: 'Interstellar',
        job: 'Director',
        character: null,
      });
    });

    it('sorts filmography by release date, most recent first', () => {
      const details = toPersonDetails(buildPerson());

      expect(details.movieCredits.crew.map((c) => c.title)).toEqual([
        'Interstellar',
        'Inception',
      ]);
    });

    it('builds Known For from the highest-vote-count credits across cast AND crew', () => {
      const details = toPersonDetails(buildPerson());

      // Crew credits must be included, not just acting (cast) ones — in this
      // fixture Nolan's crew credits (Inception: 32000 votes, Interstellar:
      // 30000) far outweigh his one acting credit (Following: 100).
      expect(details.knownFor.map((item) => item.title)).toEqual([
        'Inception',
        'Interstellar',
        'Following',
      ]);
    });

    it('does not duplicate a title the person both acted in and crewed on', () => {
      const person = buildPerson({
        movie_credits: {
          cast: [
            {
              id: 42,
              title: 'Dual Role',
              character: 'Cameo',
              poster_path: null,
              backdrop_path: null,
              release_date: '2020-01-01',
              vote_average: 7,
              vote_count: 500,
            },
          ],
          crew: [
            {
              id: 42,
              title: 'Dual Role',
              job: 'Director',
              poster_path: null,
              backdrop_path: null,
              release_date: '2020-01-01',
              vote_average: 7,
              vote_count: 500,
            },
          ],
        },
        tv_credits: { cast: [], crew: [] },
      });

      const details = toPersonDetails(person);
      expect(details.knownFor).toHaveLength(1);
    });

    it('returns null for missing biography, photo, birthday and place of birth', () => {
      const details = toPersonDetails(
        buildPerson({
          biography: '',
          profile_path: null,
          birthday: null,
          place_of_birth: null,
        }),
      );

      expect(details.biography).toBeNull();
      expect(details.profilePath).toBeNull();
      expect(details.birthday).toBeNull();
      expect(details.placeOfBirth).toBeNull();
    });

    it('handles a person with no movie or TV credits at all', () => {
      const details = toPersonDetails(
        buildPerson({ movie_credits: undefined, tv_credits: undefined }),
      );

      expect(details.movieCredits).toEqual({ acting: [], crew: [] });
      expect(details.tvCredits).toEqual({ acting: [], crew: [] });
      expect(details.knownFor).toEqual([]);
    });
  });

  describe('toPersonSearchCard', () => {
    it('normalizes a person search result with known-for titles', () => {
      const result: TmdbPersonSearchResult = {
        id: 525,
        name: 'Christopher Nolan',
        profile_path: '/nolan.jpg',
        known_for_department: 'Directing',
        known_for: [
          { id: 2, media_type: 'movie', title: 'Interstellar' },
          { id: 3, media_type: 'movie', title: 'Inception' },
        ],
      };

      expect(toPersonSearchCard(result)).toEqual({
        tmdbId: 525,
        name: 'Christopher Nolan',
        profilePath: 'https://image.tmdb.org/t/p/w185/nolan.jpg',
        knownForDepartment: 'Directing',
        knownFor: ['Interstellar', 'Inception'],
      });
    });

    it('handles a missing profile photo and empty known-for', () => {
      const result: TmdbPersonSearchResult = {
        id: 1,
        name: 'Unknown Person',
        profile_path: null,
      };

      const card = toPersonSearchCard(result);
      expect(card.profilePath).toBeNull();
      expect(card.knownFor).toEqual([]);
      expect(card.knownForDepartment).toBeNull();
    });
  });
});
