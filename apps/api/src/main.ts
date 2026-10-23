import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(
    helmet({
      // This API serves no HTML of its own (pure JSON + static /uploads
      // files), so the default script/style CSP meant for HTML pages isn't
      // relevant here and is more likely to cause confusion than help.
      contentSecurityPolicy: false,
      // The frontend (a different origin) loads uploaded avatar images
      // directly from this API — Helmet's default same-origin resource
      // policy would silently block that cross-origin <img> load.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.enableCors({
    origin: process.env.WEB_APP_URL ?? 'http://localhost:3000',
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  // Serves locally-uploaded avatars (see UsersController#uploadAvatar) as
  // plain static files — no cloud storage needed for this project's scale.
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads/',
  });
  await app.listen(process.env.PORT ?? 3001);
}
bootstrap();
