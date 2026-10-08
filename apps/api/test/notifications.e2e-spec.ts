import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Notifications (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  // Distinct from every other e2e suite's TMDB ids to avoid cross-suite
  // Movie row races (each suite's afterAll deletes its own movies by id).
  const TMDB_MOVIE_ID = 419704; // Ad Astra — stand-in for "Interstellar" in the spec's flow
  const TMDB_TV_ID = 60625; // Rick and Morty

  const suffix = Date.now().toString().slice(-8);
  const aliceEmail = `e2e-notif-alice-${suffix}@example.com`;
  const aliceUsername = `e2e_notif_alice_${suffix}`;
  const bobEmail = `e2e-notif-bob-${suffix}@example.com`;
  const bobUsername = `e2e_notif_bob_${suffix}`;
  const carolEmail = `e2e-notif-carol-${suffix}@example.com`;
  const carolUsername = `e2e_notif_carol_${suffix}`;
  const password = 'password123';

  let aliceToken: string;
  let bobToken: string;
  let carolToken: string;
  let friendshipId: string;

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
    await prisma.notification.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.activity.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.rating.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.watchlistItem.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.friendship.deleteMany({ where: { requester: { email: { in: emails } } } });
    await prisma.friendship.deleteMany({ where: { addressee: { email: { in: emails } } } });
    await prisma.movie.deleteMany({ where: { tmdbId: { in: [TMDB_MOVIE_ID, TMDB_TV_ID] } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
  });

  it('notifies Bob of an incoming FRIEND_REQUEST from Alice', async () => {
    const res = await request(app.getHttpServer())
      .post('/friends/requests')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ username: bobUsername })
      .expect(201);
    friendshipId = res.body.id;

    const bobNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    const friendRequestNotif = bobNotifications.body.results.find(
      (n: { type: string }) => n.type === 'FRIEND_REQUEST',
    );
    expect(friendRequestNotif).toBeDefined();
    expect(friendRequestNotif.actor.username).toBe(aliceUsername);
    expect(friendRequestNotif.isRead).toBe(false);
  });

  it('notifies Alice of FRIEND_REQUEST_ACCEPTED once Bob accepts', async () => {
    await request(app.getHttpServer())
      .patch(`/friends/requests/${friendshipId}/accept`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);

    const aliceNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    const acceptedNotif = aliceNotifications.body.results.find(
      (n: { type: string }) => n.type === 'FRIEND_REQUEST_ACCEPTED',
    );
    expect(acceptedNotif).toBeDefined();
    expect(acceptedNotif.actor.username).toBe(bobUsername);
  });

  it('notifies Alice of FRIEND_RATED_TITLE when Bob rates a title', async () => {
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 9,
        acting: 9,
        visuals: 9,
        music: 9,
        overall: 9,
      })
      .expect(201);

    const aliceNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    const ratedNotif = aliceNotifications.body.results.find(
      (n: { type: string }) => n.type === 'FRIEND_RATED_TITLE',
    );
    expect(ratedNotif).toBeDefined();
    expect(ratedNotif.actor.username).toBe(bobUsername);
    expect(ratedNotif.title.tmdbId).toBe(TMDB_MOVIE_ID);
    expect(ratedNotif.ratingValue).toBe(9);

    // Editing the same rating must not create a second notification.
    await request(app.getHttpServer())
      .post('/ratings')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        tmdbId: TMDB_MOVIE_ID,
        mediaType: 'MOVIE',
        plot: 8,
        acting: 8,
        visuals: 8,
        music: 8,
        overall: 8,
      })
      .expect(201);

    const afterEdit = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const ratedNotifs = afterEdit.body.results.filter(
      (n: { type: string }) => n.type === 'FRIEND_RATED_TITLE',
    );
    expect(ratedNotifs).toHaveLength(1);
  });

  it('notifies Alice of FRIEND_WATCHED_TITLE when Bob marks a title WATCHED', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: TMDB_TV_ID, mediaType: 'TV', status: 'WATCHED' })
      .expect(201);

    const aliceNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    const watchedNotif = aliceNotifications.body.results.find(
      (n: { type: string }) => n.type === 'FRIEND_WATCHED_TITLE',
    );
    expect(watchedNotif).toBeDefined();
    expect(watchedNotif.actor.username).toBe(bobUsername);
    expect(watchedNotif.title.tmdbId).toBe(TMDB_TV_ID);

    // Re-saving the same WATCHED status must not create a duplicate.
    await request(app.getHttpServer())
      .post('/watchlist')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ tmdbId: TMDB_TV_ID, mediaType: 'TV', status: 'WATCHED' })
      .expect(201);

    const afterResave = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const watchedNotifs = afterResave.body.results.filter(
      (n: { type: string }) => n.type === 'FRIEND_WATCHED_TITLE',
    );
    expect(watchedNotifs).toHaveLength(1);
  });

  it('tracks unread count and supports marking everything read', async () => {
    const before = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(before.body.count).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .patch('/notifications/read-all')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    const after = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    expect(after.body.count).toBe(0);
  });

  it('never exposes email/passwordHash/refreshTokenHash in a notification', async () => {
    const res = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('refreshTokenHash');
    expect(serialized).not.toContain(bobEmail);
  });

  it("forbids Carol (a stranger) from reading, marking read, or deleting Alice's notifications", async () => {
    const aliceNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);
    const aliceNotificationId = aliceNotifications.body.results[0].id;

    // Carol's own feed must never contain anything of Alice's/Bob's.
    const carolNotifications = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(200);
    expect(carolNotifications.body.results).toHaveLength(0);

    await request(app.getHttpServer())
      .patch(`/notifications/${aliceNotificationId}/read`)
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/notifications/${aliceNotificationId}`)
      .set('Authorization', `Bearer ${carolToken}`)
      .expect(403);
  });

  it('rejects unauthenticated access to every notifications endpoint', async () => {
    await request(app.getHttpServer()).get('/notifications').expect(401);
    await request(app.getHttpServer()).get('/notifications/unread-count').expect(401);
    await request(app.getHttpServer()).patch('/notifications/read-all').expect(401);
  });
});
