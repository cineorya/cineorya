import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { MailService } from './../src/mail/mail.service';

describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mailService: { sendPasswordResetEmail: jest.Mock };

  const suffix = Date.now().toString().slice(-8);
  const email = `e2e-reset-${suffix}@example.com`;
  const username = `e2e_reset_${suffix}`;
  const originalPassword = 'password123';
  const newPassword = 'new-password456';

  function extractTokenFromLastEmail(): string {
    const lastCall =
      mailService.sendPasswordResetEmail.mock.calls[
        mailService.sendPasswordResetEmail.mock.calls.length - 1
      ];
    const resetUrl: string = lastCall[1];
    const token = new URL(resetUrl).searchParams.get('token');
    if (!token) {
      throw new Error('No token found in reset URL');
    }
    return token;
  }

  beforeAll(async () => {
    mailService = { sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined) };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue(mailService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, username, password: originalPassword });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  it('completes the full request-reset -> reset -> login-with-new-password flow', async () => {
    await request(app.getHttpServer())
      .post('/auth/request-password-reset')
      .send({ email })
      .expect(201);

    expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      email,
      expect.stringContaining('/reset-password?token='),
    );
    const token = extractTokenFromLastEmail();

    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword })
      .expect(201);

    // Old password no longer works...
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: originalPassword })
      .expect(401);

    // ...the new one does.
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: newPassword })
      .expect(201);
    expect(loginRes.body).toHaveProperty('accessToken');

    // The token is single-use — re-submitting it must fail.
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, newPassword: 'yet-another-password' })
      .expect(400);
  });

  it('rejects an unknown/garbage token', async () => {
    await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: 'not-a-real-token', newPassword: 'whatever123' })
      .expect(400);
  });

  it('never reveals whether an email is registered', async () => {
    const known = await request(app.getHttpServer())
      .post('/auth/request-password-reset')
      .send({ email })
      .expect(201);

    const unknown = await request(app.getHttpServer())
      .post('/auth/request-password-reset')
      .send({ email: `nobody-${suffix}@example.com` })
      .expect(201);

    expect(known.body).toEqual(unknown.body);
  });

  it('rate-limits repeated password reset requests', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const res = await request(app.getHttpServer())
        .post('/auth/request-password-reset')
        .send({ email: `flood-${suffix}-${i}@example.com` });
      statuses.push(res.status);
    }

    expect(statuses).toContain(429);
  });
});
