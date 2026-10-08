import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Ratings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const TMDB_MOVIE_ID = 157336; // Interstellar

  const ownerEmail = `e2e-rater-${Date.now()}@example.com`;
  const ownerUsername = `e2e_rater_${Date.now()}`;
  const otherEmail = `e2e-other-${Date.now()}@example.com`;
  const otherUsername = `e2e_other_${Date.now()}`;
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
    await prisma.rating.deleteMany({
      where: { user: { email: { in: [ownerEmail, otherEmail] } } },
    });
    await prisma.movie.deleteMany({ where: { tmdbId: TMDB_MOVIE_ID } });
    await prisma.user.deleteMany({
      where: { email: { in: [ownerEmail, otherEmail] } },
    });
    await app.close();
  });

  it('completes the full rate -> get -> summary -> edit -> delete flow', async () => {
    // No rating yet.
    const beforeRes = await request(app.getHttpServer())
      .get(`/ratings/me/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(beforeRes.body).toEqual({ rating: null });

    // Rate it — this also creates the local Movie row from TMDB.
    const rateRes = await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 10,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
        review: 'One of my favourite movies.',
      })
      .expect(201);

    expect(rateRes.body).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      mediaType: 'MOVIE',
      movieTitle: 'Interstellar',
      plot: 10,
      review: 'One of my favourite movies.',
    });
    const ratingId: string = rateRes.body.id;

    const movieRow = await prisma.movie.findUnique({
      where: { tmdbId_mediaType: { tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE' } },
    });
    expect(movieRow).not.toBeNull();
    expect(movieRow?.title).toBe('Interstellar');

    // GET own rating.
    const meRatingRes = await request(app.getHttpServer())
      .get(`/ratings/me/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(meRatingRes.body.rating).toMatchObject({ id: ratingId, plot: 10 });

    const myRatingsRes = await request(app.getHttpServer())
      .get('/ratings/me')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(myRatingsRes.body).toHaveLength(1);
    expect(myRatingsRes.body[0].id).toBe(ratingId);

    // Public summary.
    const summaryRes = await request(app.getHttpServer())
      .get(`/movies/${TMDB_MOVIE_ID}/rating-summary`)
      .expect(200);
    expect(summaryRes.body).toMatchObject({ count: 1 });
    expect(summaryRes.body.criteria).toMatchObject({
      plot: 10,
      acting: 9,
      visuals: 10,
      music: 10,
      overall: 10,
    });

    // Public reviews list.
    const publicRatingsRes = await request(app.getHttpServer())
      .get(`/movies/${TMDB_MOVIE_ID}/ratings`)
      .expect(200);
    expect(publicRatingsRes.body.totalResults).toBe(1);
    expect(publicRatingsRes.body.results[0]).toMatchObject({
      username: ownerUsername,
      review: 'One of my favourite movies.',
    });
    expect(publicRatingsRes.body.results[0]).not.toHaveProperty('userId');

    // Re-rating the same movie must update, not duplicate.
    const secondRateRes = await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 6,
        acting: 6,
        visuals: 6,
        music: 6,
        overall: 6,
      })
      .expect(201);
    expect(secondRateRes.body.id).toBe(ratingId);

    // Exactly one rating row should exist for this movie overall (no duplicate).
    const totalRatingsForMovie = await prisma.rating.count({
      where: { movie: { tmdbId: TMDB_MOVIE_ID } },
    });
    expect(totalRatingsForMovie).toBe(1);

    // Edit via PATCH.
    const patchRes = await request(app.getHttpServer())
      .patch(`/ratings/${ratingId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ plot: 8, review: 'Updated my mind slightly.' })
      .expect(200);
    expect(patchRes.body).toMatchObject({
      plot: 8,
      acting: 6,
      review: 'Updated my mind slightly.',
    });

    // Another user cannot edit or delete this rating.
    await request(app.getHttpServer())
      .patch(`/ratings/${ratingId}`)
      .set('Authorization', `Bearer ${otherAccessToken}`)
      .send({ plot: 1 })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/ratings/${ratingId}`)
      .set('Authorization', `Bearer ${otherAccessToken}`)
      .expect(403);

    // Owner deletes their own rating.
    await request(app.getHttpServer())
      .delete(`/ratings/${ratingId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(204);

    const afterDeleteRes = await request(app.getHttpServer())
      .get(`/ratings/me/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .expect(200);
    expect(afterDeleteRes.body).toEqual({ rating: null });

    const summaryAfterDelete = await request(app.getHttpServer())
      .get(`/movies/${TMDB_MOVIE_ID}/rating-summary`)
      .expect(200);
    expect(summaryAfterDelete.body).toEqual({
      average: 0,
      count: 0,
      criteria: { plot: 0, acting: 0, visuals: 0, music: 0, overall: 0 },
    });
  });

  it('rejects out-of-range rating values', async () => {
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 11,
        acting: 9,
        visuals: 10,
        music: 10,
        overall: 10,
      })
      .expect(400);
  });

  it('rejects rating without authentication', async () => {
    await request(app.getHttpServer())
      .post('/ratings')
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 10,
        acting: 10,
        visuals: 10,
        music: 10,
        overall: 10,
      })
      .expect(401);
  });

  it('returns an empty public summary for a movie nobody rated', async () => {
    const neverRatedTmdbId = 1; // extremely unlikely to collide with a seeded rating
    const res = await request(app.getHttpServer())
      .get(`/movies/${neverRatedTmdbId}/rating-summary`)
      .expect(200);
    expect(res.body).toEqual({
      average: 0,
      count: 0,
      criteria: { plot: 0, acting: 0, visuals: 0, music: 0, overall: 0 },
    });
  });
});
