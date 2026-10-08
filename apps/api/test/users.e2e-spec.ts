import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Users / Profile (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const TMDB_MOVIE_ID = 550; // Fight Club

  const suffix = Date.now().toString().slice(-8);
  const email = `e2e-profile-${suffix}@example.com`;
  const username = `e2e_p_${suffix}`;
  const otherEmail = `e2e-profile-other-${suffix}@example.com`;
  const otherUsername = `e2e_po_${suffix}`;
  const password = 'password123';
  let newUsername: string;

  let accessToken: string;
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

    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, username, password });
    accessToken = reg.body.accessToken;

    const otherReg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: otherEmail, username: otherUsername, password });
    otherAccessToken = otherReg.body.accessToken;

    newUsername = `${username}_renamed`;
  });

  afterAll(async () => {
    await prisma.favoriteMovie.deleteMany({
      where: { user: { email: { in: [email, otherEmail] } } },
    });
    await prisma.rating.deleteMany({
      where: { user: { email: { in: [email, otherEmail] } } },
    });
    await prisma.watchlistItem.deleteMany({
      where: { user: { email: { in: [email, otherEmail] } } },
    });
    await prisma.movie.deleteMany({ where: { tmdbId: TMDB_MOVIE_ID } });
    await prisma.user.deleteMany({
      where: { email: { in: [email, otherEmail] } },
    });
    await app.close();
  });

  it('completes register -> edit profile -> rate -> watch -> favorite -> public profile -> remove favorite', async () => {
    // GET /users/me returns the full profile without secrets.
    const meRes = await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(meRes.body).toMatchObject({ email, username, favoriteGenreIds: [] });
    expect(meRes.body).not.toHaveProperty('passwordHash');
    expect(meRes.body).not.toHaveProperty('refreshTokenHash');

    // Edit profile: username + avatarUrl + favoriteGenreIds.
    const editRes = await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        username: newUsername,
        avatarUrl: 'https://example.com/avatar.png',
        favoriteGenreIds: [878, 18],
      })
      .expect(200);
    expect(editRes.body).toMatchObject({
      username: newUsername,
      avatarUrl: 'https://example.com/avatar.png',
      favoriteGenreIds: [878, 18],
    });

    // Username conflict with another existing user.
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ username: otherUsername })
      .expect(409);

    // Rate the movie — creates the local Movie row from TMDB.
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 9,
        acting: 10,
        visuals: 8,
        music: 7,
        overall: 9,
        review: 'A twisted classic.',
      })
      .expect(201);

    // Mark it as watched.
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE', status: 'WATCHED' })
      .expect(201);

    // Favorite it.
    const favRes = await request(app.getHttpServer())
      .post('/users/me/favorites')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE' })
      .expect(201);
    expect(favRes.body).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      title: 'Fight Club',
    });

    // Adding the same favorite again must not duplicate it.
    await request(app.getHttpServer())
      .post('/users/me/favorites')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE' })
      .expect(201);
    const favoriteCount = await prisma.favoriteMovie.count({
      where: { movie: { tmdbId: TMDB_MOVIE_ID } },
    });
    expect(favoriteCount).toBe(1);

    // Check favorite status (used by the frontend to render the toggle).
    const myFavRes = await request(app.getHttpServer())
      .get(`/users/me/favorites/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(myFavRes.body.favorite).toMatchObject({ tmdbId: TMDB_MOVIE_ID });

    // Public profile.
    const publicRes = await request(app.getHttpServer())
      .get(`/users/${newUsername}`)
      .expect(200);

    expect(publicRes.body.user).toMatchObject({
      username: newUsername,
      avatarUrl: 'https://example.com/avatar.png',
      favoriteGenreIds: [878, 18],
    });
    expect(publicRes.body.user).not.toHaveProperty('email');
    expect(JSON.stringify(publicRes.body)).not.toContain(email);
    expect(JSON.stringify(publicRes.body)).not.toContain('passwordHash');

    expect(publicRes.body.stats).toMatchObject({
      ratingsCount: 1,
      averageRating: 9,
      watchedCount: 1,
      watchingCount: 0,
      plannedCount: 0,
      favoriteMoviesCount: 1,
    });

    expect(publicRes.body.favoriteMovies).toHaveLength(1);
    expect(publicRes.body.favoriteMovies[0]).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      title: 'Fight Club',
    });
    expect(publicRes.body.recentRatings).toHaveLength(1);
    expect(publicRes.body.recentRatings[0]).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      overall: 9,
      review: 'A twisted classic.',
    });
    expect(publicRes.body.recentlyWatched).toHaveLength(1);
    expect(publicRes.body.recentlyWatched[0]).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
    });

    // Public favorites list, paginated.
    const favListRes = await request(app.getHttpServer())
      .get(`/users/${newUsername}/favorites`)
      .expect(200);
    expect(favListRes.body.totalResults).toBe(1);
    expect(favListRes.body.results[0]).toMatchObject({
      tmdbId: TMDB_MOVIE_ID,
      title: 'Fight Club',
    });

    // Remove the favorite.
    await request(app.getHttpServer())
      .delete(`/users/me/favorites/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(204);

    const afterRemoveRes = await request(app.getHttpServer())
      .get(`/users/${newUsername}`)
      .expect(200);
    expect(afterRemoveRes.body.stats.favoriteMoviesCount).toBe(0);
    expect(afterRemoveRes.body.favoriteMovies).toHaveLength(0);

    const myFavAfterRemoveRes = await request(app.getHttpServer())
      .get(`/users/me/favorites/${TMDB_MOVIE_ID}?mediaType=MOVIE`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(myFavAfterRemoveRes.body).toEqual({ favorite: null });
  });

  it('rejects editing another user\'s profile implicitly (JWT always targets the caller)', async () => {
    // There is no "edit someone else's profile" endpoint — PATCH /users/me
    // always targets the authenticated caller, so verify the other user's
    // token cannot rename *this* test's user.
    const res = await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${otherAccessToken}`)
      .send({ username: `${otherUsername}_still_mine` })
      .expect(200);
    expect(res.body.username).toBe(`${otherUsername}_still_mine`);

    const profile = await request(app.getHttpServer())
      .get(`/users/${newUsername}`)
      .expect(200);
    expect(profile.body.user.username).toBe(newUsername);
  });

  it('returns 404 for an unknown username', async () => {
    await request(app.getHttpServer())
      .get('/users/does-not-exist-at-all')
      .expect(404);
  });

  it('rejects unauthenticated profile/favorite mutations', async () => {
    await request(app.getHttpServer()).get('/users/me').expect(401);
    await request(app.getHttpServer()).patch('/users/me').send({}).expect(401);
    await request(app.getHttpServer())
      .post('/users/me/favorites')
      .send({ tmdbId: TMDB_MOVIE_ID, mediaType: 'MOVIE' })
      .expect(401);
  });
});
