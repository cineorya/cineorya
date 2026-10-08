import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Recommendations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Distinct from every other e2e suite's TMDB ids to avoid cross-suite
  // Movie row races (each suite's afterAll deletes its own movies by id).
  const MOVIE_ALICE_LOVES = 299534; // Avengers: Endgame (Action/Adventure/Sci-Fi)
  const MOVIE_ALICE_WATCHED = 872585; // Oppenheimer (Drama/History/Thriller)
  const MOVIE_BOB_LOVES_1 = 299536; // Avengers: Infinity War (also Sci-Fi)
  const MOVIE_BOB_LOVES_2 = 324857; // Spider-Man: Into the Spider-Verse

  const SCI_FI_GENRE_ID = 878;

  const suffix = Date.now().toString().slice(-8);
  const aliceEmail = `e2e-rec-alice-${suffix}@example.com`;
  const aliceUsername = `e2e_rec_alice_${suffix}`;
  const bobEmail = `e2e-rec-bob-${suffix}@example.com`;
  const bobUsername = `e2e_rec_bob_${suffix}`;
  const strangerEmail = `e2e-rec-stranger-${suffix}@example.com`;
  const strangerUsername = `e2e_rec_stranger_${suffix}`;
  const password = 'password123';

  let aliceToken: string;
  let bobToken: string;
  let strangerToken: string;

  const fullRating = (overall: number) => ({
    plot: overall,
    acting: overall,
    visuals: overall,
    music: overall,
    overall,
  });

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
    aliceToken = alice.body.accessToken;

    const bob = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: bobEmail, username: bobUsername, password });
    bobToken = bob.body.accessToken;

    const stranger = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: strangerEmail, username: strangerUsername, password });
    strangerToken = stranger.body.accessToken;

    // Alice: favorite genre, a loved rating, and a WATCHED title.
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ favoriteGenreIds: [SCI_FI_GENRE_ID] })
      .expect(200);

    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tmdbId: MOVIE_ALICE_LOVES, mediaType: 'MOVIE', ...fullRating(10) })
      .expect(201);

    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ tmdbId: MOVIE_ALICE_WATCHED, mediaType: 'MOVIE', status: 'WATCHED' })
      .expect(201);

    // Alice and Bob become friends.
    const friendRequest = await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: bobUsername })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/friends/requests/${friendRequest.body.id}/accept`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    // Bob rates a couple of titles highly — the social signal for Alice.
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: MOVIE_BOB_LOVES_1, mediaType: 'MOVIE', ...fullRating(9) })
      .expect(201);

    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: MOVIE_BOB_LOVES_2, mediaType: 'MOVIE', ...fullRating(9) })
      .expect(201);
  });

  afterAll(async () => {
    const emails = [aliceEmail, bobEmail, strangerEmail];
    await prisma.activity.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.rating.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.watchlistItem.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.favoriteMovie.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.friendship.deleteMany({
      where: { requester: { email: { in: emails } } },
    });
    await prisma.friendship.deleteMany({
      where: { addressee: { email: { in: emails } } },
    });
    await prisma.movie.deleteMany({
      where: {
        tmdbId: {
          in: [
            MOVIE_ALICE_LOVES,
            MOVIE_ALICE_WATCHED,
            MOVIE_BOB_LOVES_1,
            MOVIE_BOB_LOVES_2,
          ],
        },
      },
    });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  it("returns personalized, hybrid recommendations for Alice that exclude what she already rated/watched and surface Bob's signal", async () => {
    const res = await request(app.getHttpServer())
      .get('/recommendations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .query({ mediaType: 'MOVIE', limit: 50 })
      .expect(200);

    expect(res.body.results.length).toBeGreaterThan(0);

    // Already-rated and already-WATCHED titles must never be recommended.
    const tmdbIds = res.body.results.map((r: { tmdbId: number }) => r.tmdbId);
    expect(tmdbIds).not.toContain(MOVIE_ALICE_LOVES);
    expect(tmdbIds).not.toContain(MOVIE_ALICE_WATCHED);

    // No duplicates.
    expect(new Set(tmdbIds).size).toBe(tmdbIds.length);

    // Bob (an accepted friend) loved two titles — at least one should surface
    // with a social reason attached.
    const bobSignal = res.body.results.find((r: { tmdbId: number }) =>
      [MOVIE_BOB_LOVES_1, MOVIE_BOB_LOVES_2].includes(r.tmdbId),
    );
    expect(bobSignal).toBeDefined();
    expect(
      bobSignal.recommendation.reasons.some((reason: string) =>
        reason.toLowerCase().includes('friend'),
      ),
    ).toBe(true);

    // Every item must carry an explainable reason and a 0..1 score.
    for (const item of res.body.results) {
      expect(item.recommendation.reasons.length).toBeGreaterThan(0);
      expect(item.recommendation.score).toBeGreaterThanOrEqual(0);
      expect(item.recommendation.score).toBeLessThanOrEqual(1);
    }

    // Sorted by score, descending.
    const scores = res.body.results.map(
      (r: { recommendation: { score: number } }) => r.recommendation.score,
    );
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('still returns recommendations once Bob is removed as a friend, without his private signal', async () => {
    const friends = await request(app.getHttpServer())
      .get('/friends')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const friendship = friends.body.find((f: { username: string }) => f.username === bobUsername);
    expect(friendship).toBeDefined();

    await request(app.getHttpServer())
      .delete(`/friends/${friendship.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(204);

    const res = await request(app.getHttpServer())
      .get('/recommendations')
      .set('Authorization', `Bearer ${aliceToken}`)
      .query({ mediaType: 'MOVIE', limit: 50 })
      .expect(200);

    const bobSignal = res.body.results.find((r: { tmdbId: number }) =>
      [MOVIE_BOB_LOVES_1, MOVIE_BOB_LOVES_2].includes(r.tmdbId),
    );
    if (bobSignal) {
      expect(
        bobSignal.recommendation.reasons.some((reason: string) =>
          reason.toLowerCase().includes('friend'),
        ),
      ).toBe(false);
    }
  });

  it('never errors for a brand new user with no ratings, favorites, or friends', async () => {
    const res = await request(app.getHttpServer())
      .get('/recommendations')
      .set('Authorization', `Bearer ${strangerToken}`)
      .expect(200);

    expect(res.body).toHaveProperty('results');
    expect(Array.isArray(res.body.results)).toBe(true);
  });

  it('rejects unauthenticated access', async () => {
    await request(app.getHttpServer()).get('/recommendations').expect(401);
  });
});
