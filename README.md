# Cineorya

Cineorya — веб-платформа для каталогизации, поиска, оценки и рекомендаций фильмов и сериалов.
Дипломный проект: упрощённая комбинация возможностей IMDb, Letterboxd и Trakt.tv.

## Основная функциональность

- регистрация и авторизация пользователей (JWT + refresh token);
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
- простая админ-панель.

## Стек

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query
**Backend:** Node.js, NestJS, TypeScript, REST API
**БД:** PostgreSQL, Prisma ORM
**Авторизация:** JWT, refresh token, Passport.js, bcrypt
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
├── docker-compose.yml   # локальный PostgreSQL 16
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

## Локальный запуск

### Требования

- Node.js 18+
- pnpm 9+ (`corepack enable` или `npm install -g pnpm`)
- Docker (для локального PostgreSQL)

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

Запустите локальный PostgreSQL и примените миграции:

```bash
pnpm db:up        # поднять PostgreSQL 16 в Docker
pnpm db:migrate    # создать/применить Prisma-миграции
pnpm db:generate   # сгенерировать Prisma Client
```

Другие команды для работы с БД:

```bash
pnpm db:down     # остановить PostgreSQL
pnpm db:studio   # открыть Prisma Studio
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

Проверка подключения backend к БД: `GET http://localhost:3001/health`.

### Сборка

```bash
pnpm build
```

### Тесты (backend)

```bash
pnpm test
pnpm test:e2e
```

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
