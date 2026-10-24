import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

// Defaults to on in development, off in production unless explicitly
// overridden — the API serves no secrets through Swagger itself (no env
// values, no password/refreshToken hashes are ever part of a DTO), but a
// public docs UI still isn't something a production deploy should expose
// by default.
function isSwaggerEnabled(): boolean {
  if (process.env.SWAGGER_ENABLED !== undefined) {
    return process.env.SWAGGER_ENABLED === 'true';
  }
  return process.env.NODE_ENV !== 'production';
}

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

  if (isSwaggerEnabled()) {
    const config = new DocumentBuilder()
      .setTitle('Cineorya API')
      .setDescription(
        'REST API for Cineorya — movie/TV cataloging, ratings, watchlist, ' +
          'social features and recommendations. Catalog data (movies, TV, ' +
          'people) is proxied and normalized from TMDB; this API never ' +
          'exposes the TMDB token itself.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Paste the access token returned by POST /auth/login or /auth/register. ' +
            'The refresh token is a separate, HttpOnly cookie — never sent via this header.',
        },
        'access-token',
      )
      .addTag('Auth')
      .addTag('Users')
      .addTag('Movies / TV')
      .addTag('People')
      .addTag('Ratings')
      .addTag('Watchlist')
      .addTag('Friends')
      .addTag('Feed')
      .addTag('Recommendations')
      .addTag('Notifications')
      .addTag('Reports')
      .addTag('Admin')
      .addTag('Health')
      .build();

    const document = SwaggerModule.createDocument(app, config, {
      // Every route is explicitly @ApiTags'd (including per-method splits
      // like TmdbController's Movies/TV vs People routes) — without this,
      // Swagger also auto-adds a tag derived from the controller's class
      // name, duplicating/cluttering the grouping this already sets up.
      autoTagControllers: false,
    });
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`[Bootstrap] Cineorya API listening on port ${port}`);
}
bootstrap();
