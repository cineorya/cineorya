import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Watchlist (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const TMDB_MOVIE_ID = 27205; // Inception
  const TMDB_TV_ID = 1396; // Breaking Bad

  const ownerEmail = `e2e-watchlist-${Date.now()}@example.com`;
  const ownerUsername = `e2e_watchlist_${Date.now()}`;
  const otherEmail = `e2e-watchlist-other-${Date.now()}@example.com`;
  const otherUsername = `e2e_watchlist_other_${Date.now()}`;
  const password = 'password123';

  let ownerAccessToken: string;
  let otherAccessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    const ownerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: ownerEmail, username: ownerUsername, password });
    ownerAccessToken = ownerRes.body.accessToken;

    const otherRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: otherEmail, username: otherUsername, password });
    otherAccessToken = otherRes.body.accessToken;
  });

  afterAll(async () => {
    await prisma.watchlistItem.deleteMany({
      where: { user: { email: { in: [ownerEmail, otherEmail] } } },
    });
    await prisma.movie.deleteMany({
      where: { tmdbId: { in: [TMDB_MOVIE_ID, TMDB_TV_ID] } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, otherEmail] } },
    });
    await app.close();
  });

  it('completes the full add -> list -> status change -> TV progress -> remove flow', async () => {
    // No item yet.
    const beforeRes = await request(app.getHttpServer())
      .get(`/watchlist/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(beforeRes.body).toEqual({ item: null });

    // Add the movie as PLANNED — this also creates the local Movie row.
    const addMovieRes = await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE', status: 'PLANNED' })
      .expect(201);

    expect(addMovieRes.body).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      mediaType: 'MOVIE',
      title: 'Inception',
      status: 'PLANNED',
      currentSeason: null,
      currentEpisode: null,
    });
    const movieItemId: string = addMovieRes.body.id;

    // GET watchlist lists it.
    const listRes = await request(app.getHttpServer())
      .get('/watchlist')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(listRes.body.totalResults).toBe(1);
    expect(listRes.body.results[0].id).toBe(movieItemId);

    // Re-adding the same title must upsert, not duplicate.
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE', status: 'PLANNED' })
      .expect(201);
    const totalMovieItems = await prisma.watchlistItem.count({
      where: { movie: { tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE' } },
    });
    expect(totalMovieItems).toBe(1);

    // PLANNED -> WATCHED.
    const patchRes = await request(app.getHttpServer())
      .patch(`/watchlist/${movieItemId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ status: 'WATCHED' })
      .expect(200);
    expect(patchRes.body.status).toBe('WATCHED');

    // Add a TV show with WATCHING progress.
    const addTvRes = await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        tmdbId: TMDB_TV_ID,
        mediaType: 'TV',
        status: 'WATCHING',
        currentSeason: 1,
        currentEpisode: 3,
      })
      .expect(201);
    expect(addTvRes.body).toMatchObject({
      tmdbId: TMDB_TV_ID,
      mediaType: 'TV',
      title: 'Breaking Bad',
      status: 'WATCHING',
      currentSeason: 1,
      currentEpisode: 3,
    });
    const tvItemId: string = addTvRes.body.id;

    // GET the TV item back directly.
    const tvItemRes = await request(app.getHttpServer())
      .get(`/watchlist/${TMDB_TV_ID}?mediaType=TV`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(tvItemRes.body.item).toMatchObject({
      id: tvItemId,
      currentSeason: 1,
      currentEpisode: 3,
    });

    // Filtering by mediaType/status.
    const tvOnlyRes = await request(app.getHttpServer())
      .get('/watchlist?mediaType=TV')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(tvOnlyRes.body.totalResults).toBe(1);
    expect(tvOnlyRes.body.results[0].id).toBe(tvItemId);

    const watchedOnlyRes = await request(app.getHttpServer())
      .get('/watchlist?status=WATCHED')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(watchedOnlyRes.body.totalResults).toBe(1);
    expect(watchedOnlyRes.body.results[0].id).toBe(movieItemId);

    // Another user cannot edit or delete this item.
    await request(app.getHttpServer())
      .patch(`/watchlist/${movieItemId}`)
      .set('Authorization', `Bearer ${otherAccessToken}`)
      .send({ status: 'PLANNED' })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/watchlist/${movieItemId}`)
      .set('Authorization', `Bearer ${otherAccessToken}`)
      .expect(403);

    // Remove the movie item.
    await request(app.getHttpServer())
      .delete(`/watchlist/${movieItemId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(204);

    const afterRemoveRes = await request(app.getHttpServer())
      .get(`/watchlist/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(afterRemoveRes.body).toEqual({ item: null });

    // The TV item must be unaffected.
    const tvStillThereRes = await request(app.getHttpServer())
      .get(`/watchlist/${TMDB_TV_ID}?mediaType=TV`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(tvStillThereRes.body.item).toMatchObject({ id: tvItemId });
  });

  it('rejects an episode number beyond the season episode count', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        tmdbId: TMDB_TV_ID,
        mediaType: 'TV',
        status: 'WATCHING',
        currentSeason: 1,
        currentEpisode: 999,
      })
      .expect(400);
  });

  it('rejects requests without authentication', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE', status: 'PLANNED' })
      .expect(401);
    await request(app.getHttpServer()).get('/watchlist').expect(401);
  });
});
