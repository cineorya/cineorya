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
