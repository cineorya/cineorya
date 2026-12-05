# Cineorya

Cineorya — веб-платформа для каталогизации, поиска, оценки и рекомендаций фильмов и сериалов.
Дипломный проект: упрощённая комбинация возможностей IMDb, Letterboxd и Trakt.tv.

> **Instrukcja uruchomienia (PL):** [INSTRUKCJA_URUCHOMIENIA.md](INSTRUKCJA_URUCHOMIENIA.md) — cała aplikacja jedną komendą w Dockerze.

## Основная функциональность

- регистрация и авторизация пользователей (JWT + refresh token);
- сброс забытого пароля по email-ссылке;
- профили пользователей;
- каталог фильмов и сериалов (данные из TMDB API);
- поиск и фильтрация;
- страница фильма / сериала;
- многокритериальная оценка (сюжет, актёрская игра, визуальные эффекты, музыка, общее впечатление) по шкале 1–10;
- текстовые отзывы;
- watchlist и статусы просмотра;
- отслеживание прогресса просмотра сериалов;
- система друзей и лента активности друзей;
- рекомендации;
- простая админ-панель;
- Redis-кеширование публичного TMDB-каталога.

## Стек

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query
**Backend:** Node.js, NestJS, TypeScript, REST API
**БД:** PostgreSQL, Prisma ORM
**Авторизация:** JWT, refresh token, Passport.js, bcrypt
**Безопасность:** Helmet (security headers), rate limiting (`@nestjs/throttler`)
**Данные о фильмах:** TMDB API
**Инфраструктура:** Redis, Swagger/OpenAPI, Docker/Docker Compose, Jest, Playwright

## Архитектура

Модульный монолит. Monorepo на pnpm workspaces:

```
cineorya/
├── apps/
│   ├── web/        # Next.js frontend (http://localhost:3000)
│   └── api/        # NestJS backend (http://localhost:3001)
│       └── prisma/ # Prisma schema и миграции
├── packages/
│   └── shared/      # общие типы/утилиты для web и api
├── docs/
├── docker-compose.yml   # локальный PostgreSQL 16 + Redis 7
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

Поток данных:

```
Next.js (web)
    ↓
NestJS (api)
    ↓               ↘
PostgreSQL        Redis (кеш TMDB-каталога)
                       ↓
                     TMDB API
```

Redis используется как **некритичный** cache-aside слой только для часто запрашиваемых,
редко меняющихся публичных данных TMDB-каталога (popular/trending/genres/детали фильма или
сериала) — см. `apps/api/src/cache`. Персональные данные (auth, профиль, рейтинги,
watchlist, notifications, admin) никогда не кешируются. Если Redis недоступен, API
продолжает работать штатно, просто без кеша — см. раздел «Redis» ниже.

## Локальный запуск

### Требования

- Node.js 18+
- pnpm 9+ (`corepack enable` или `npm install -g pnpm`)
- Docker (для локального PostgreSQL и Redis)

### Установка зависимостей

```bash
pnpm install
```

### База данных

Скопируйте файлы окружения (если их ещё нет):

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

Запустите локальный PostgreSQL + Redis и примените миграции:

```bash
pnpm db:up        # поднять PostgreSQL 16 и Redis 7 в Docker
pnpm db:migrate    # создать/применить Prisma-миграции
pnpm db:generate   # сгенерировать Prisma Client
```

Другие команды для работы с БД:

```bash
pnpm db:down     # остановить PostgreSQL и Redis
pnpm db:studio   # открыть Prisma Studio
```

## Redis

Redis is used as a non-critical cache for frequently requested TMDB catalog data
(`GET /movies/popular`, `/tv/popular`, `/movies/trending`, `/genres`, а также детали
конкретного фильма/сериала по `tmdbId`). Кешируется уже нормализованный Cineorya-формат
ответа, а не сырой TMDB JSON — так внутренний формат TMDB может меняться без последствий
для структуры кеша.

Инвалидация — простой TTL (30 минут для popular, 15 минут для trending, 1 час для деталей
фильма/сериала, 24 часа для списка жанров), без сложной event-based инвалидации. Персональные
данные (auth, `/users/me`, ratings/watchlist текущего пользователя, notifications, admin
endpoints) никогда не кешируются и не используют Redis как session store.

Если Redis недоступен (контейнер не запущен, упал в середине работы) — API продолжает
работать: запросы просто идут напрямую в TMDB без кеша, в логах появляется предупреждение
(`CacheService`), и ни один endpoint не возвращает ошибку только из-за недоступности Redis.
`GET /health` отдельно показывает состояние Redis (`"redis": "up" | "down"`), не влияя на
общий `status`, который зависит только от PostgreSQL.

Проверить вручную:

```bash
docker compose exec redis redis-cli KEYS "tmdb:*"
docker compose exec redis redis-cli TTL "tmdb:movies:popular:1"
docker compose stop redis   # API продолжит работать, просто без кеша
docker compose start redis  # для повторного подключения нужен перезапуск backend-процесса
```

### Запуск в режиме разработки

Запустить frontend и backend одновременно:

```bash
pnpm dev
```

Или по отдельности:

```bash
pnpm dev:web   # Next.js — http://localhost:3000
pnpm dev:api   # NestJS  — http://localhost:3001
```

Проверка подключения backend к PostgreSQL и Redis: `GET http://localhost:3001/health`.

### Сборка

```bash
pnpm build
```

### Тесты (backend)

```bash
pnpm test
pnpm test:e2e
```

## Безопасность

### Rate limiting

Все эндпоинты защищены глобальным rate limiting (`@nestjs/throttler`, 120 запросов/мин
на IP по умолчанию). Чувствительные к брутфорсу auth-эндпоинты имеют более строгие лимиты:

- `POST /auth/login`, `POST /auth/register` — 5 запросов/мин;
- `POST /auth/refresh` — 10 запросов/мин;
- `POST /auth/request-password-reset`, `POST /auth/reset-password` — 5 запросов/час.

При превышении лимита API возвращает `429 Too Many Requests`.

### Security headers

Подключён [Helmet](https://helmetjs.github.io/) (`X-Content-Type-Options`,
`X-Frame-Options`, `Strict-Transport-Security` и т.д.). CSP отключён намеренно —
API не отдаёт HTML, только JSON и статику из `/uploads`.

### Сброс пароля

`POST /auth/request-password-reset` → `POST /auth/reset-password` — полноценный флоу с
одноразовым токеном (хранится только хеш, TTL 30 минут), который инвалидирует все текущие
сессии после смены пароля. Ответ на `request-password-reset` всегда одинаков независимо от
того, существует ли email в системе — так нельзя узнать по ответу API, зарегистрирован ли
конкретный адрес.

**Важно:** в проекте не настроен реальный email-провайдер (SMTP/SendGrid/Resend и т.п.) —
это вне scope дипломного проекта. Вместо реальной отправки `MailService`
(`apps/api/src/mail/mail.service.ts`) логирует ссылку на сброс в консоль backend:

```
[MailService] [DEV EMAIL] Password reset requested for user@example.com. Reset link: http://localhost:3000/reset-password?token=...
```

Для production-варианта достаточно заменить реализацию `sendPasswordResetEmail` на вызов
настоящего провайдера — остальной флоу (генерация токена, хеширование, проверка, инвалидация
сессий) уже полностью готов и протестирован.

## Админ-панель

Доступ к `/admin` (frontend) и `/admin/*` (backend) требует роль `ADMIN`.
По умолчанию при регистрации все пользователи получают роль `USER` — специального
публичного endpoint для получения прав администратора нет и не будет (это сделано
намеренно, из соображений безопасности).

Чтобы назначить первого администратора, зарегистрируйте обычного пользователя через
`/register`, затем выполните (БД должна быть запущена и доступна по `DATABASE_URL`):

```bash
pnpm admin:promote user@example.com
```

Скрипт (`apps/api/scripts/promote-admin.js`) напрямую обращается к Postgres через Prisma
Client и устанавливает `role = ADMIN` для пользователя с указанным email. Он не
компилируется в билд приложения и не доступен через HTTP — это чисто development-инструмент.

После повышения роли пользователю нужно повторно авторизоваться (`/login`) или обновить
сессию (`/auth/refresh`, `/auth/me`) — backend всегда проверяет актуальную роль из БД при
каждом запросе к `/admin/*`, а не роль, записанную в уже выданном access-токене, но
frontend продолжит показывать старые данные `CurrentUser`, пока сессия не обновится.

## Production-like Docker (локальный production-стенд)

Отдельный от dev-окружения production-ready стек: `web` (Next.js standalone server) →
`api` (NestJS production build) → `postgres` / `redis`, всё в контейнерах, без
`pnpm dev` / `nest start --watch` / `next dev`. Файл `docker-compose.prod.yml` —
**отдельный** от основного `docker-compose.yml` (тот остаётся dev-инструментом для
`postgres`+`redis` при локальной разработке) и использует собственное имя Compose-проекта
(`cineorya-prod`), поэтому безопасно поднимать оба стека одновременно без конфликтов
контейнеров/вольюмов.

### Запуск

```bash
cp .env.prod.example .env.prod
# заполните .env.prod реальными значениями — отдельными от dev .env!
# (случайные POSTGRES_PASSWORD / JWT_ACCESS_SECRET / JWT_REFRESH_SECRET, напр. через
#  `openssl rand -base64 48`, и свой TMDB_API_TOKEN)

docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

Логи:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod logs -f
```

Остановить:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod down
# добавьте -v, чтобы также удалить вольюмы (postgres data + uploads) —
# используется только для чистого теста "с нуля", не в обычном workflow.
```

Стек включает `caddy` как единственную точку входа — публикуются только `80`/`443`.
`web`/`api`/`postgres`/`redis` не публикуются на хост вообще (`expose`-only), доступны
только внутри Docker-сети по DNS-именам. Домены для Caddy берутся из
`WEB_DOMAIN`/`API_DOMAIN` в `.env.prod` — см. `Caddyfile`. Для чисто локального прогона
без реального домена (`WEB_DOMAIN=localhost`) Caddy автоматически использует свой
внутренний CA вместо Let's Encrypt (см. `docs/deployment.md`, раздел "Локальный dry run").

`NEXT_PUBLIC_API_URL` вшивается в клиентский бандл на этапе **сборки** образа `web`
(через `build.args` в `docker-compose.prod.yml`) — это должен быть URL, доступный из
браузера конечного пользователя (`https://api.<домен>`), а не Docker-only хостнейм
(`http://api:3001` браузер не резолвит).

### Чем production-стенд отличается от dev

- `prisma migrate deploy` вместо `prisma migrate dev` — применяет уже существующие
  миграции, ничего не генерирует и не сидирует автоматически.
- `SWAGGER_ENABLED=false` по умолчанию — `/docs` и `/docs-json` недоступны (404).
- Refresh-cookie: `Secure=true` (включается автоматически при `NODE_ENV=production`), без
  `Domain` (host-only для `API_DOMAIN`). На реальном домене без HTTPS эта cookie браузером
  устанавливаться не будет — отсюда обязательный TLS через Caddy.
- Загруженные аватарки хранятся в отдельном именованном Docker-вольюме
  (`cineorya_api_uploads`), а не в «эфемерном» слое контейнера — переживают пересборку/
  рестарт `api`.

### Cookie / CORS при frontend и API на разных поддоменах

Реальная production-схема: frontend на `https://cineorya.app`, API на
`https://api.cineorya.app` — разные origin, но один и тот же registrable domain
(`cineorya.app`), то есть браузер считает их **same-site** (хоть и не same-origin).
Это важно для `SameSite=Lax`: правило Lax блокирует cookie только в **cross-site**
запросах — в cross-origin-но-same-site запросах (ровно наш случай — `fetch` с
`cineorya.app` на `api.cineorya.app`) cookie отправляется как обычно. Поэтому:

- `Domain=.cineorya.app` на cookie **не нужен** — refresh-запрос всегда идёт именно на
  `api.cineorya.app`, которому достаточно host-only cookie (её и выставляет текущий код,
  без изменений).
- Frontend обязан слать запросы с `credentials: 'include'` — уже так в
  `apps/web/src/lib/api.ts` (все fetch-вызовы к API).
- CORS: `origin` = точное значение `WEB_APP_URL` (одно конкретное значение, без wildcard),
  `credentials: true` — уже так в `apps/api/src/main.ts`, никаких изменений не требуется.
- Если бы frontend и API были на **разных** registrable domains (не поддоменах одного
  домена) — это стало бы cross-site, и `SameSite=Lax` cookie в таких запросах браузер бы
  не отправлял; пришлось бы переходить на `SameSite=None` (требует `Secure`, что уже есть)
  — но текущая схема (поддомены одного домена) этого не требует.

## Production deployment (VPS)

Пошаговый guide для реального деплоя на VPS (Hetzner или аналог) с Caddy, DNS, firewall,
backup и post-deploy чеклистом — см. **[`docs/deployment.md`](docs/deployment.md)**.
