import {
  BadGatewayException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TmdbService } from './tmdb.service';

describe('TmdbService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  const buildService = async (config: Record<string, string | undefined>) => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TmdbService,
        {
          provide: ConfigService,
          useValue: { get: (key: string) => config[key] },
        },
      ],
    }).compile();

    return module.get(TmdbService);
  };

  it('throws ServiceUnavailableException when no API token is configured', async () => {
    const service = await buildService({ TMDB_API_TOKEN: undefined });

    await expect(service.getPopularMovies(1)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('sends a Bearer token and returns parsed JSON on success', async () => {
    const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ page: 1, results: [], total_pages: 1, total_results: 0 }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await service.getPopularMovies(1);

    expect(result).toEqual({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    });
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/movie/popular');
    expect(options.headers.Authorization).toBe('Bearer test-token');
  });

  it('maps a TMDB 404 response to NotFoundException', async () => {
    const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 404 }) as unknown as typeof fetch;

    await expect(service.getMovieDetails(999999)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('maps other upstream failures to BadGatewayException', async () => {
    const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 500 }) as unknown as typeof fetch;

    await expect(service.getPopularMovies(1)).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('maps network failures to BadGatewayException', async () => {
    const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    await expect(service.getPopularMovies(1)).rejects.toThrow(
      BadGatewayException,
    );
  });

  describe('getPersonDetails', () => {
    it('requests the person endpoint with movie/tv credits appended', async () => {
      const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ id: 525, name: 'Christopher Nolan' }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const result = await service.getPersonDetails(525);

      expect(result).toEqual({ id: 525, name: 'Christopher Nolan' });
      const [url] = fetchMock.mock.calls[0];
      expect(String(url)).toContain('/person/525');
      expect(String(url)).toContain('append_to_response=movie_credits%2Ctv_credits');
    });

    it('maps an unknown person id to NotFoundException', async () => {
      const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
      global.fetch = jest
        .fn()
        .mockResolvedValue({ ok: false, status: 404 }) as unknown as typeof fetch;

      await expect(service.getPersonDetails(999999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('searchPeople', () => {
    it('requests the person search endpoint', async () => {
      const service = await buildService({ TMDB_API_TOKEN: 'test-token' });
      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ page: 1, results: [], total_pages: 1, total_results: 0 }),
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      await service.searchPeople('nolan', 1);

      const [url] = fetchMock.mock.calls[0];
      expect(String(url)).toContain('/search/person');
      expect(String(url)).toContain('query=nolan');
    });
  });
});
