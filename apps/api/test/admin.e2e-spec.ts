import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Admin (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Distinct from every other e2e suite's TMDB ids to avoid cross-suite
  // Movie row races (each suite's afterAll deletes its own movies by id).
  const TMDB_REVIEW_MOVIE_ID = 76341; // Mad Max: Fury Road
  const TMDB_IMPORT_ID = 20526; // Despicable Me

  const suffix = Date.now().toString().slice(-8);
  const aliceEmail = `e2e-admin-alice-${suffix}@example.com`;
  const aliceUsername = `e2e_admin_alice_${suffix}`;
  const bobEmail = `e2e-admin-bob-${suffix}@example.com`;
  const bobUsername = `e2e_admin_bob_${suffix}`;
  const daveEmail = `e2e-admin-dave-${suffix}@example.com`;
  const daveUsername = `e2e_admin_dave_${suffix}`;
  const password = 'password123';

  let aliceId: string;
  let aliceToken: string; // issued BEFORE promotion — still claims role: USER
  let bobId: string;
  let bobToken: string;
  let daveId: string;

  let importedMovieId: string;
  let importedTvId: string;
  let moderatedRatingId: string;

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

    const alice = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: aliceEmail, username: aliceUsername, password });
    aliceId = alice.body.user.id;
    aliceToken = alice.body.accessToken;

    const bob = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: bobEmail, username: bobUsername, password });
    bobId = bob.body.user.id;
    bobToken = bob.body.accessToken;

    const dave = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: daveEmail, username: daveUsername, password });
    daveId = dave.body.user.id;
  });

  afterAll(async () => {
    const emails = [aliceEmail, bobEmail, daveEmail];
    await prisma.rating.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.watchlistItem.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.favoriteMovie.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.movie.deleteMany({
      where: { tmdbId: { in: [TMDB_REVIEW_MOVIE_ID, TMDB_IMPORT_ID] } },
    });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  it('rejects a plain USER with 403 and an anonymous caller with 401', async () => {
    await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);

    await request(app.getHttpServer()).get('/admin/stats').expect(401);
  });

  it("re-checks the DB role rather than trusting a stale access token's role claim", async () => {
    // Simulates the `pnpm admin:promote` CLI: a direct DB write, with no
    // HTTP endpoint involved. Alice's token above was issued while she was
    // still a USER and still claims role: USER inside it.
    await prisma.user.update({ where: { id: aliceId }, data: { role: 'ADMIN' } });

    const res = await request(app.getHttpServer())
      .get('/admin/stats')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    expect(res.body).toHaveProperty('usersCount');
    expect(res.body).toHaveProperty('moviesCount');
    expect(res.body).toHaveProperty('reviewsCount');
  });

  it('lists users, supports search and role filtering, and never leaks secrets', async () => {
    const all = await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(JSON.stringify(all.body)).not.toContain('passwordHash');
    expect(JSON.stringify(all.body)).not.toContain('refreshTokenHash');

    const searched = await request(app.getHttpServer())
      .get('/admin/users')
      .query({ query: bobUsername })
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(searched.body.results.map((u: { username: string }) => u.username)).toContain(
      bobUsername,
    );

    const admins = await request(app.getHttpServer())
      .get('/admin/users')
      .query({ role: 'ADMIN' })
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const adminUsernames = admins.body.results.map((u: { username: string }) => u.username);
    expect(adminUsernames).toContain(aliceUsername);
    expect(adminUsernames).not.toContain(bobUsername);
  });

  it('returns user detail without secrets', async () => {
    const res = await request(app.getHttpServer())
      .get(`/admin/users/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    expect(res.body.user.username).toBe(bobUsername);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('forbids self role-change and self-delete, and a plain USER cannot change roles at all', async () => {
    await request(app.getHttpServer())
      .patch(`/admin/users/${aliceId}/role`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ role: 'USER' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/admin/users/${aliceId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/admin/users/${daveId}/role`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ role: 'ADMIN' })
      .expect(403);
  });

  it('promotes and then deletes a user as admin', async () => {
    const promoted = await request(app.getHttpServer())
      .patch(`/admin/users/${daveId}/role`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ role: 'ADMIN' })
      .expect(200);
    expect(promoted.body.role).toBe('ADMIN');

    await request(app.getHttpServer())
      .delete(`/admin/users/${daveId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .get(`/admin/users/${daveId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(404);
  });

  it("moderates a review without deleting Bob's underlying rating", async () => {
    const rated = await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        tmdbId: TMDB_REVIEW_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 9,
        acting: 8,
        visuals: 9,
        music: 8,
        overall: 9,
        review: 'A genuinely great action movie.',
      })
      .expect(201);
    moderatedRatingId = rated.body.id;

    const reviews = await request(app.getHttpServer())
      .get('/admin/reviews')
      .query({ query: 'great action' })
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(
      reviews.body.results.some(
        (r: { ratingId: string }) => r.ratingId === moderatedRatingId,
      ),
    ).toBe(true);

    await request(app.getHttpServer())
      .delete(`/admin/reviews/${moderatedRatingId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(204);

    // Removed from the moderation queue (no non-null review left to show)...
    const afterDelete = await request(app.getHttpServer())
      .get('/admin/reviews')
      .query({ query: 'great action' })
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(
      afterDelete.body.results.some(
        (r: { ratingId: string }) => r.ratingId === moderatedRatingId,
      ),
    ).toBe(false);

    // ...but the numeric rating is still there, publicly, with review=null.
    const publicRatings = await request(app.getHttpServer())
      .get(`/movies/${TMDB_REVIEW_MOVIE_ID}/ratings`)
      .expect(200);
    const bobsRating = publicRatings.body.results.find(
      (r: { username: string }) => r.username === bobUsername,
    );
    expect(bobsRating).toBeDefined();
    expect(bobsRating.overall).toBe(9);
    expect(bobsRating.review).toBeNull();
  });

  it('a plain USER cannot moderate reviews', async () => {
    await request(app.getHttpServer())
      .delete(`/admin/reviews/${moderatedRatingId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);
  });

  it('imports a title from TMDB, is idempotent, and keeps MOVIE/TV distinct', async () => {
    const firstImport = await request(app.getHttpServer())
      .post('/admin/titles/import')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tmdbId: TMDB_IMPORT_ID, mediaType: 'MOVIE' })
      .expect(201);
    importedMovieId = firstImport.body.id;
    expect(firstImport.body.tmdbId).toBe(TMDB_IMPORT_ID);
    expect(firstImport.body.mediaType).toBe('MOVIE');

    const secondImport = await request(app.getHttpServer())
      .post('/admin/titles/import')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tmdbId: TMDB_IMPORT_ID, mediaType: 'MOVIE' })
      .expect(201);
    expect(secondImport.body.id).toBe(importedMovieId);

    const tvImport = await request(app.getHttpServer())
      .post('/admin/titles/import')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tmdbId: TMDB_IMPORT_ID, mediaType: 'TV' })
      .expect(201);
    importedTvId = tvImport.body.id;
    expect(importedTvId).not.toBe(importedMovieId);
    expect(tvImport.body.mediaType).toBe('TV');
  });

  it('edits only the allowed local fields of a title, and lists/searches titles', async () => {
    const originalTitle = (
      await request(app.getHttpServer())
        .get('/admin/titles')
        .query({ query: '', mediaType: 'MOVIE' })
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200)
    ).body.results.find((t: { id: string }) => t.id === importedMovieId).title;

    const edited = await request(app.getHttpServer())
      .patch(`/admin/titles/${importedMovieId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: 'Edited Local Title', tmdbId: 999999, mediaType: 'TV' })
      .expect(200);
    expect(edited.body.title).toBe('Edited Local Title');
    // tmdbId/mediaType must never be mass-assignable through this endpoint.
    expect(edited.body.tmdbId).toBe(TMDB_IMPORT_ID);
    expect(edited.body.mediaType).toBe('MOVIE');

    const revert = await request(app.getHttpServer())
      .patch(`/admin/titles/${importedMovieId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ title: originalTitle })
      .expect(200);
    expect(revert.body.title).toBe(originalTitle);

    const searched = await request(app.getHttpServer())
      .get('/admin/titles')
      .query({ query: originalTitle, mediaType: 'MOVIE' })
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(
      searched.body.results.some((t: { id: string }) => t.id === importedMovieId),
    ).toBe(true);
  });

  it('a plain USER cannot import or edit titles', async () => {
    await request(app.getHttpServer())
      .post('/admin/titles/import')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: TMDB_IMPORT_ID, mediaType: 'MOVIE' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/admin/titles/${importedMovieId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ title: 'Hacked Title' })
      .expect(403);
  });

  it('rejects unauthenticated access to every admin endpoint', async () => {
    await request(app.getHttpServer()).get('/admin/stats').expect(401);
    await request(app.getHttpServer()).get('/admin/users').expect(401);
    await request(app.getHttpServer()).get('/admin/reviews').expect(401);
    await request(app.getHttpServer()).get('/admin/titles').expect(401);
  });
});
