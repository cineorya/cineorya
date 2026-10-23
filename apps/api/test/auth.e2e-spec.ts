import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { REFRESH_COOKIE_NAME } from './../src/auth/auth.controller';

function extractRefreshCookie(setCookieHeader: string[] | undefined): string {
  const cookie = (setCookieHeader ?? []).find((c) =>
    c.startsWith(`${REFRESH_COOKIE_NAME}=`),
  );
  if (!cookie) {
    throw new Error('Refresh cookie was not set');
  }
  return cookie.split(';')[0];
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const email = `e2e-${Date.now()}@example.com`;
  const username = `e2e_${Date.now()}`;
  const password = 'password123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('completes the full register -> me -> refresh (rotation) -> logout flow using an HttpOnly cookie', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, username, password })
      .expect(201);

    expect(registerRes.body.user).toMatchObject({ email, username });
    expect(registerRes.body.user).not.toHaveProperty('passwordHash');
    expect(registerRes.body.user).not.toHaveProperty('refreshTokenHash');
    expect(registerRes.body).toHaveProperty('accessToken');
    // The refresh token must never be exposed in the JSON body.
    expect(registerRes.body).not.toHaveProperty('refreshToken');

    const setCookie = registerRes.headers['set-cookie'] as unknown as string[];
    const firstRefreshCookie = extractRefreshCookie(setCookie);
    expect(firstRefreshCookie).toContain(`${REFRESH_COOKIE_NAME}=`);
    const rawCookieHeader = (setCookie ?? []).find((c) =>
      c.startsWith(`${REFRESH_COOKIE_NAME}=`),
    )!;
    expect(rawCookieHeader).toMatch(/HttpOnly/i);
    expect(rawCookieHeader).toMatch(/SameSite=Lax/i);

    const { accessToken } = registerRes.body;

    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(meRes.body).toMatchObject({ email, username });
    expect(meRes.body).not.toHaveProperty('passwordHash');
    expect(meRes.body).not.toHaveProperty('refreshTokenHash');

    // Refresh relies solely on the HttpOnly cookie, not a request body.
    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', firstRefreshCookie)
      .expect(201);

    expect(refreshRes.body).toHaveProperty('accessToken');
    expect(refreshRes.body).not.toHaveProperty('refreshToken');
    const newAccessToken = refreshRes.body.accessToken;

    const rotatedCookie = extractRefreshCookie(
      refreshRes.headers['set-cookie'] as unknown as string[],
    );
    expect(rotatedCookie).not.toBe(firstRefreshCookie);

    // The old (pre-rotation) refresh cookie must no longer work.
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', firstRefreshCookie)
      .expect(401);

    // The logout response must clear the refresh cookie.
    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${newAccessToken}`)
      .set('Cookie', rotatedCookie)
      .expect(200);
    const logoutSetCookie = logoutRes.headers[
      'set-cookie'
    ] as unknown as string[];
    const clearedCookie = (logoutSetCookie ?? []).find((c) =>
      c.startsWith(`${REFRESH_COOKIE_NAME}=`),
    );
    expect(clearedCookie).toMatch(/Expires=Thu, 01 Jan 1970/i);

    // The rotated refresh token is invalidated server-side by logout.
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Cookie', rotatedCookie)
      .expect(401);
  });

  it('rejects /auth/refresh without a cookie', async () => {
    await request(app.getHttpServer()).post('/auth/refresh').expect(401);
  });

  it('rejects registration with a duplicate email', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        username: `${username}_dup`,
        password,
      })
      .expect(409);
  });

  it('rejects login with wrong password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
  });

  it('rejects /auth/me without a token', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('sets an HttpOnly refresh cookie on login too', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(201);

    expect(loginRes.body).not.toHaveProperty('refreshToken');
    const cookie = extractRefreshCookie(
      loginRes.headers['set-cookie'] as unknown as string[],
    );
    expect(cookie).toContain(`${REFRESH_COOKIE_NAME}=`);
  });

  it('rate-limits repeated login attempts (brute-force protection)', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email, password: 'definitely-wrong' });
      statuses.push(res.status);
    }

    expect(statuses).toContain(429);
  });
});
