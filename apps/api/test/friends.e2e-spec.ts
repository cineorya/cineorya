import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Friends + Activity Feed (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const TMDB_MOVIE_ID = 680; // Pulp Fiction
  const TMDB_TV_ID = 1399; // Game of Thrones

  const suffix = Date.now().toString().slice(-8);
  const aliceEmail = `e2e-alice-${suffix}@example.com`;
  const aliceUsername = `e2e_alice_${suffix}`;
  const bobEmail = `e2e-bob-${suffix}@example.com`;
  const bobUsername = `e2e_bob_${suffix}`;
  const carolEmail = `e2e-carol-${suffix}@example.com`;
  const carolUsername = `e2e_carol_${suffix}`;
  const password = 'password123';

  let aliceToken: string;
  let bobToken: string;
  let carolToken: string;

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

    const carol = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: carolEmail, username: carolUsername, password });
    carolToken = carol.body.accessToken;
  });

  afterAll(async () => {
    const emails = [aliceEmail, bobEmail, carolEmail];
    await prisma.activity.deleteMany({
      where: { user: { email: { in: emails } } },
    });
    await prisma.rating.deleteMany({
      where: { user: { email: { in: emails } } },
    });
    await prisma.watchlistItem.deleteMany({
      where: { user: { email: { in: emails } } },
    });
    await prisma.friendship.deleteMany({
      where: { requester: { email: { in: emails } } },
    });
    await prisma.friendship.deleteMany({
      where: { addressee: { email: { in: emails } } },
    });
    await prisma.movie.deleteMany({
      where: { tmdbId: { in: [TMDB_MOVIE_ID, TMDB_TV_ID] } },
    });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  it('completes the full friend request -> accept -> activity -> feed -> unfriend flow', async () => {
    // Alice sends Bob a friend request.
    const sendRes = await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: bobUsername })
      .expect(201);
    const friendshipId: string = sendRes.body.id;

    // Sending it again while pending is a clear conflict.
    await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: bobUsername })
      .expect(409);

    // Bob sees it in incoming; Alice sees it in outgoing.
    const incomingRes = await request(app.getHttpServer())
      .get('/friends/requests/incoming')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);
    expect(incomingRes.body).toHaveLength(1);
    expect(incomingRes.body[0]).toMatchObject({
      id: friendshipId,
      username: aliceUsername,
    });

    const outgoingRes = await request(app.getHttpServer())
      .get('/friends/requests/outgoing')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(outgoingRes.body).toHaveLength(1);
    expect(outgoingRes.body[0]).toMatchObject({
      id: friendshipId,
      username: bobUsername,
    });

    // Only the addressee (Bob) can accept.
    await request(app.getHttpServer())
      .patch(`/friends/requests/${friendshipId}/accept`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/friends/requests/${friendshipId}/accept`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    // Friendship status from both sides.
    const statusForAliceRes = await request(app.getHttpServer())
      .get(`/users/${bobUsername}/friendship-status`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(statusForAliceRes.body).toEqual({ status: 'FRIENDS' });

    const friendsListRes = await request(app.getHttpServer())
      .get('/friends')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(friendsListRes.body).toHaveLength(1);
    expect(friendsListRes.body[0]).toMatchObject({ username: bobUsername });

    // Bob rates a movie and starts watching a TV show.
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 9,
        acting: 9,
        visuals: 9,
        music: 8,
        overall: 9,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: TMDB_TV_ID, mediaType: 'TV', status: 'WATCHING' })
      .expect(201);

    // Alice's feed shows Bob's activity, newest first.
    const feedRes = await request(app.getHttpServer())
      .get('/feed')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(feedRes.body.totalResults).toBeGreaterThanOrEqual(2);
    const types = feedRes.body.results.map((item: { type: string }) => item.type);
    expect(types).toEqual(
      expect.arrayContaining(['RATED_TITLE', 'STARTED_WATCHING']),
    );
    expect(
      feedRes.body.results.every(
        (item: { user: { username: string } }) =>
          item.user.username === bobUsername,
      ),
    ).toBe(true);
    // Sorted newest first.
    const timestamps = feedRes.body.results.map((item: { createdAt: string }) =>
      new Date(item.createdAt).getTime(),
    );
    expect(timestamps).toEqual([...timestamps].sort((a, b) => b - a));

    // A stranger (Carol) sees nothing from Bob.
    const carolFeedRes = await request(app.getHttpServer())
      .get('/feed')
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(200);
    expect(carolFeedRes.body.totalResults).toBe(0);

    // Alice removes Bob as a friend.
    await request(app.getHttpServer())
      .delete(`/friends/${friendshipId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(204);

    const statusAfterRemoveRes = await request(app.getHttpServer())
      .get(`/users/${bobUsername}/friendship-status`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(statusAfterRemoveRes.body).toEqual({ status: 'NONE' });

    const feedAfterRemoveRes = await request(app.getHttpServer())
      .get('/feed')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(feedAfterRemoveRes.body.totalResults).toBe(0);
  });

  it('supports rejecting a request and sending a fresh one afterwards', async () => {
    const sendRes = await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${carolToken}`)
      .send({ username: bobUsername })
      .expect(201);
    const friendshipId: string = sendRes.body.id;

    await request(app.getHttpServer())
      .patch(`/friends/requests/${friendshipId}/reject`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    const statusRes = await request(app.getHttpServer())
      .get(`/users/${bobUsername}/friendship-status`)
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(200);
    expect(statusRes.body).toEqual({ status: 'NONE' });

    // A fresh request after rejection must succeed (reusing the same row).
    const secondSendRes = await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${carolToken}`)
      .send({ username: bobUsername })
      .expect(201);
    expect(secondSendRes.body.id).toBe(friendshipId);

    const totalFriendshipsForPair = await prisma.friendship.count({
      where: {
        OR: [
          { requester: { username: carolUsername }, addressee: { username: bobUsername } },
          { requester: { username: bobUsername }, addressee: { username: carolUsername } },
        ],
      },
    });
    expect(totalFriendshipsForPair).toBe(1);

    // Cancel the outgoing request.
    await request(app.getHttpServer())
      .delete(`/friends/${friendshipId}`)
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(204);

    const finalStatusRes = await request(app.getHttpServer())
      .get(`/users/${bobUsername}/friendship-status`)
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(200);
    expect(finalStatusRes.body).toEqual({ status: 'NONE' });
  });

  it('rejects sending a request to yourself and to an unknown user', async () => {
    await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: aliceUsername })
      .expect(400);

    await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: 'no-such-user-at-all' })
      .expect(404);
  });

  it('rejects unauthenticated access to every friends/feed endpoint', async () => {
    await request(app.getHttpServer())
      .post('/friends/requests')
      .send({ username: bobUsername })
      .expect(401);
    await request(app.getHttpServer()).get('/friends').expect(401);
    await request(app.getHttpServer()).get('/feed').expect(401);
  });
});
