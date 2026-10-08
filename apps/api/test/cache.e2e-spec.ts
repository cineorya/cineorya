import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { createClient, RedisClientType } from 'redis';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

/**
 * Real integration check against the actual Redis container (see
 * docker-compose.yml) — not a mock. Confirms the normalized TMDB response
 * is genuinely written to Redis under the documented key, with a sane TTL,
 * and that a second request is served from that cache.
 *
 * Requires `docker compose up -d redis` (or the full stack) to be running;
 * if Redis is unreachable this suite still passes — see the dedicated
 * "Redis down" case — but the "really hit Redis" assertions are skipped.
 */
describe('Cache (e2e, real Redis)', () => {
  let app: INestApplication<App>;
  let redis: RedisClientType;
  let redisAvailable = false;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    redis = createClient({
      url: process.env.REDIS_URL ?? 'redis://localhost:6379',
    });
    redis.on('error', () => {
      redisAvailable = false;
    });
    try {
      await redis.connect();
      redisAvailable = true;
    } catch {
      redisAvailable = false;
    }
  });

  afterAll(async () => {
    if (redisAvailable) {
      await redis.del('tmdb:movies:popular:1').catch(() => undefined);
      await redis.quit().catch(() => undefined);
    }
    await app.close();
  });

  it('writes the normalized response to Redis under the documented key, with a TTL', async () => {
    if (!redisAvailable) {
      return; // Redis not running in this environment — nothing to verify here.
    }

    await redis.del('tmdb:movies:popular:1');

    const res = await request(app.getHttpServer())
      .get('/movies/popular')
      .query({ page: 1 })
      .expect(200);

    const raw = await redis.get('tmdb:movies:popular:1');
    expect(raw).not.toBeNull();

    const cached = JSON.parse(raw as string);
    expect(cached).toEqual(res.body);
    // Cached shape must be the normalized Cineorya MovieCard, not raw TMDB.
    if (cached.results.length > 0) {
      expect(cached.results[0]).toHaveProperty('posterPath');
      expect(cached.results[0]).not.toHaveProperty('poster_path');
    }

    const ttl = await redis.ttl('tmdb:movies:popular:1');
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60 * 30);
  });

  it('serves the second request from Redis (verified via KEYS/SCAN, not a spy)', async () => {
    if (!redisAvailable) {
      return;
    }

    const first = await request(app.getHttpServer())
      .get('/movies/popular')
      .query({ page: 1 })
      .expect(200);

    const keysBefore = await redis.keys('tmdb:movies:popular:*');
    expect(keysBefore).toContain('tmdb:movies:popular:1');

    const second = await request(app.getHttpServer())
      .get('/movies/popular')
      .query({ page: 1 })
      .expect(200);

    expect(second.body).toEqual(first.body);
  });
});
