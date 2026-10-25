# 01 — Project Source of Truth

> Zweryfikowane względem repozytorium Cineorya na dzień 2026-10-25
> (ostatni commit: `chore: add production deployment configuration`).
> Wszystkie ścieżki plików, nazwy klas i liczby pochodzą z realnego kodu —
> nie z wcześniejszych dokumentów projektowych.

## 1. Nazwa projektu

**Cineorya** — monorepo pnpm: `apps/web` (frontend), `apps/api` (backend),
`packages/shared` (patrz uwaga w §9).

## 2. Główny cel

Platforma do katalogowania, wielokryterialnej oceny i odkrywania filmów oraz
seriali, z warstwą społeczną (friends/activity feed) i hybrydowym systemem
rekomendacji łączącym sygnał treściowy, kolaboratywny i społeczny.

## 3. Problem, który projekt rozwiązuje

Istniejące platformy (IMDb, Letterboxd, Trakt — patrz plan porównania w
dokumencie 04) rozdzielają funkcje między kilka serwisów: jeden do ocen,
inny do watchlist/TV-tracking, inny do rekomendacji społecznych. Cineorya
łączy w jednej aplikacji: wielokryterialną ocenę (5 kryteriów, nie jedna
liczba), watchlist z postępem sezonów/odcinków, graf znajomych z activity
feed, oraz rekomendacje łączące trzy sygnały naraz. *(Sformułowanie
wyróżnika do pracy — patrz dokument 03 i 04; unikać twierdzeń typu "nie
istnieje nic podobnego" bez dowodu.)*

## 4. Grupy użytkowników

| Rola | Dostęp |
|---|---|
| **Guest** (niezalogowany) | Home, katalog filmów/seriali, search, discover/filtry, strony osób (cast/crew), publiczne profile, publiczne recenzje (ze spoiler-gate) |
| **User** (zalogowany, `Role.USER`) | wszystko z Guest + rating/review, favorites, watchlist, profil/avatar, friends, activity feed, notifications, reports, recommendations, zmiana hasła/usunięcie konta |
| **Admin** (`Role.ADMIN`) | wszystko z User + `/admin/*`: statystyki, zarządzanie użytkownikami i rolami, moderacja recenzji, obsługa reports, import/edycja tytułów |

Role zdefiniowane w `enum Role { USER ADMIN }` (`apps/api/prisma/schema.prisma`).
Brak publicznego endpointu do samo-nadawania roli `ADMIN` — pierwsza
promocja wymaga ręcznego skryptu (`apps/api/scripts/promote-admin.js`),
celowo z powodów bezpieczeństwa (patrz dokument 10).

## 5. Finalne moduły (backend, NestJS)

Lista `imports` z `apps/api/src/app.module.ts` (16 modułów rejestrowanych
globalnie) + `MovieCatalogModule` (bez własnego kontrolera, importowany
wewnętrznie przez `RatingsModule`, `WatchlistModule`, `UsersModule`,
`AdminModule`):

| Moduł | Kontroler | Serwis | Rola |
|---|---|---|---|
| `AuthModule` | `auth.controller.ts` | `auth.service.ts` | rejestracja, login, refresh, logout, reset/change hasła |
| `UsersModule` | `users.controller.ts` | `users.service.ts` | profil, avatar, favorites, publiczne profile |
| `TmdbModule` | `tmdb.controller.ts` | `tmdb.service.ts` | katalog filmów/seriali/osób proxy z TMDB + cache |
| `MovieCatalogModule` | — | `movie-catalog.service.ts` | lazy-create lokalnego `Movie` wg `(tmdbId, mediaType)` |
| `RatingsModule` | `ratings.controller.ts` | `ratings.service.ts` | wielokryterialne oceny i recenzje |
| `WatchlistModule` | `watchlist.controller.ts` | `watchlist.service.ts` | PLANNED/WATCHING/WATCHED + postęp TV |
| `FriendsModule` | `friends.controller.ts` | `friends.service.ts` | zaproszenia, akceptacja, lista znajomych |
| `ActivityModule` | `feed.controller.ts` | `activity.service.ts` | activity feed znajomych |
| `NotificationsModule` | `notifications.controller.ts` | `notifications.service.ts` | powiadomienia (friend request, rated, watched...) |
| `BlocksModule` | `blocks.controller.ts` | `blocks.service.ts` | blokowanie użytkowników |
| `ReportsModule` | `reports.controller.ts` | `reports.service.ts` | zgłaszanie recenzji/użytkowników |
| `RecommendationsModule` | `recommendations.controller.ts` | `recommendations.service.ts` | hybrydowy system rekomendacji |
| `AdminModule` | `admin.controller.ts` | `admin.service.ts` | panel administracyjny |
| `CacheModule` | — | `cache.service.ts` | wrapper Redis, cache-aside, graceful fallback |
| `PrismaModule` | — | `prisma.service.ts` | dostęp do bazy |
| `MailModule` | — | `mail.service.ts` | wysyłka linku resetu hasła (dev: log do stdout) |
| `AppModule` (root) | `app.controller.ts` | `app.service.ts` | `GET /`, `GET /health` |

Frontend (`apps/web/src/app`, Next.js App Router) — strony: `/`, `/movies`,
`/movies/[id]`, `/tv`, `/tv/[id]`, `/people/[id]`, `/search`, `/login`,
`/register`, `/forgot-password`, `/reset-password`, `/profile`,
`/profile/edit`, `/users/[username]`, `/watchlist`, `/friends`,
`/notifications`, `/recommendations`, `/settings`,
`/admin`, `/admin/users`, `/admin/reviews`, `/admin/reports`, `/admin/titles`.

## 6. Finalne funkcjonalności — status

Format wg wymaganego szablonu. **Status: IMPLEMENTED** dla wszystkiego
poniżej (zweryfikowane w kodzie); gdzie status jest inny, zaznaczone.

### Auth

Status: IMPLEMENTED
Backend: `apps/api/src/auth/` (`auth.controller.ts`, `auth.service.ts`, `strategies/jwt.strategy.ts`, `guards/`)
Frontend: `apps/web/src/app/login`, `/register`, `/forgot-password`, `/reset-password`, `apps/web/src/lib/auth-context.tsx`, `auth.ts`, `api.ts`
Database: `User.passwordHash`, `refreshTokenHash`, `passwordResetTokenHash`, `passwordResetTokenExpiresAt`
Tests: `apps/api/src/auth/auth.service.spec.ts`, `test/auth.e2e-spec.ts`, `test/password-reset.e2e-spec.ts`, `apps/web/e2e-browser/auth-flows.spec.ts`
Opis: register/login/logout, JWT access + refresh rotation, HttpOnly refresh cookie, SHA-256 hash refresh-tokena w bazie, forgot/reset password (token z TTL 30 min), change password, delete account — patrz dokument 10 dla pełnego opisu bezpieczeństwa.

### Katalog TMDB (Movies/TV/People)

Status: IMPLEMENTED
Backend: `apps/api/src/tmdb/` (`tmdb.controller.ts`, `tmdb.service.ts`, `mappers.ts`)
Frontend: `apps/web/src/app/movies`, `/tv`, `/people/[id]`, `/search`
Database: brak dedykowanego modelu — dane proxy'owane na żywo z TMDB (tylko tytuły z interakcją użytkownika trafiają do lokalnej tabeli `Movie`, patrz §4 i dokument 07)
Tests: `apps/api/src/tmdb/tmdb.service.spec.ts`, `tmdb.controller.spec.ts`, `apps/web/e2e-browser/guest-pages.spec.ts`
Opis: popular/trending/discover/search dla filmów i seriali, szczegóły tytułu, strony osób (cast/crew, filmografia), gatunki — wszystko proxy + cache-aside (Redis) nigdy bez fallbacku na błąd.

### Ratings (wielokryterialne oceny)

Status: IMPLEMENTED
Backend: `apps/api/src/ratings/` (`ratings.controller.ts`, `ratings.service.ts`)
Frontend: `apps/web/src/components/rating/` (`rating-panel.tsx`, `rating-selector.tsx`)
Database: `Rating` (`plot`, `acting`, `visuals`, `music`, `overall`, `review`, `containsSpoiler`), unique `(userId, movieId)`
Tests: `apps/api/src/ratings/ratings.service.spec.ts`, `test/ratings.e2e-spec.ts`, `apps/web/e2e-browser/rating-watchlist.spec.ts`
Opis: 5 niezależnych kryteriów + opcjonalna recenzja tekstowa + flaga spoilera (gate na froncie, nie cenzura treści).

### Watchlist

Status: IMPLEMENTED
Backend: `apps/api/src/watchlist/`
Frontend: `apps/web/src/components/watchlist/`, `apps/web/src/app/watchlist`
Database: `WatchlistItem` (`status: PLANNED|WATCHING|WATCHED`, `currentSeason`, `currentEpisode`), unique `(userId, movieId)`, index `(userId, status)`
Tests: `apps/api/src/watchlist/watchlist.service.spec.ts`, `test/watchlist.e2e-spec.ts`, `apps/web/e2e-browser/rating-watchlist.spec.ts`
Opis: trzy statusy, śledzenie sezonu/odcinka dla seriali w statusie WATCHING.

### Favorites

Status: IMPLEMENTED
Backend: `apps/api/src/users/` (`POST/DELETE/GET /users/me/favorites`)
Frontend: `apps/web/src/components/favorite/`
Database: `FavoriteMovie`, unique `(userId, movieId)`
Tests: `apps/api/src/users/users.service.spec.ts`
Opis: niezależna od watchlist/ratings lista "favorite movies", widoczna na publicznym profilu.

### Profile / Avatar / Settings

Status: IMPLEMENTED
Backend: `apps/api/src/users/` (`uploadAvatar`, `me`, `username`), `avatar-upload.config.ts`
Frontend: `apps/web/src/app/profile`, `/profile/edit`, `/settings`, `/users/[username]`
Database: `User.avatarUrl`, `favoriteGenreIds Int[]`
Tests: `apps/api/src/users/users.service.spec.ts`
Opis: avatar przechowywany lokalnie (multer → `apps/api/uploads/avatars`, Docker volume w produkcji — patrz dokument 15), favorite genres jako sygnał dla rekomendacji.

### Friends / Activity Feed / Blocks

Status: IMPLEMENTED
Backend: `apps/api/src/friends/`, `apps/api/src/activity/`, `apps/api/src/blocks/`
Frontend: `apps/web/src/app/friends`, `apps/web/src/components/friends/`, `apps/web/src/components/feed/`
Database: `Friendship` (normalizowana para `userAId/userBId` + `requesterId/addresseeId`, status PENDING/ACCEPTED/REJECTED), `Activity`, `Block`
Tests: `apps/api/src/friends/friends.service.spec.ts`, `test/friends.e2e-spec.ts`, `apps/web/e2e-browser/friends.spec.ts`
Opis: zaproszenia do przyjaźni, activity feed (RATED_TITLE/ADDED_TO_WATCHLIST/STARTED_WATCHING/WATCHED_TITLE/FAVORITED_TITLE), jednostronne blokowanie usuwające istniejącą przyjaźń i blokujące nowe zaproszenia.

### Notifications

Status: IMPLEMENTED
Backend: `apps/api/src/notifications/`
Frontend: `apps/web/src/app/notifications`, `apps/web/src/components/notifications/`, `apps/web/src/lib/notifications-cache.ts`
Database: `Notification` (`FRIEND_REQUEST`, `FRIEND_REQUEST_ACCEPTED`, `FRIEND_RATED_TITLE`, `FRIEND_WATCHED_TITLE`), relacje `user`/`actor` (SetNull) / `movie`
Tests: `apps/api/src/notifications/notifications.service.spec.ts`, `test/notifications.e2e-spec.ts`
Opis: unread count, mark read/read-all, delete.

### Reports / Moderation

Status: IMPLEMENTED
Backend: `apps/api/src/reports/`, admin moderation w `apps/api/src/admin/`
Frontend: `apps/web/src/components/report/`, `apps/web/src/app/admin/reports`, `/admin/reviews`
Database: `Report` (`targetType: REVIEW|USER`, `reason`, `status`), dokładnie jedno z `reportedRatingId`/`reportedUserId`
Tests: `apps/api/src/reports/reports.service.spec.ts`, `test/admin.e2e-spec.ts`
Opis: zgłaszanie recenzji lub użytkowników, kolejka moderacyjna w panelu admina niezależna od samego usuwania recenzji przez admina.

### Recommendations

Status: IMPLEMENTED
Backend: `apps/api/src/recommendations/recommendations.service.ts` (725 linii — pełny opis algorytmu w dokumencie 09)
Frontend: `apps/web/src/app/recommendations`, `apps/web/src/components/recommendations/`
Database: brak dedykowanego modelu — czyta `Rating`, `FavoriteMovie`, `WatchlistItem`, `Friendship`, `Movie.genreIds`
Tests: `apps/api/src/recommendations/recommendations.service.spec.ts`, `test/recommendations.e2e-spec.ts`
Opis: hybrydowy, **w pełni deterministyczny** (bez uczenia maszynowego) silnik ważący sygnał treściowy (0.5), kolaboratywny (0.3) i społeczny (0.2) + fallback cold-start na trending TMDB.

### Admin Panel

Status: IMPLEMENTED
Backend: `apps/api/src/admin/` (`admin.controller.ts`, `admin.service.ts`, `guards/roles.guard.ts`, `decorators/roles.decorator.ts`)
Frontend: `apps/web/src/app/admin/*`, `apps/web/src/components/admin/admin-guard.tsx`
Database: czyta/zmienia `User.role`, usuwa `Rating`, zarządza `Report`, importuje/edytuje `Movie`
Tests: `test/admin.e2e-spec.ts`, `apps/api/src/admin/guards/roles.guard.spec.ts`, `apps/web/e2e-browser/admin.spec.ts`
Opis: statystyki, zarządzanie użytkownikami/rolami, moderacja recenzji, obsługa reports, import/edycja tytułów katalogu. `RolesGuard` zawsze re-czyta rolę z bazy (nie z payloadu JWT) — rola zmienia się od razu, bez czekania na wygaśnięcie tokena.

### Swagger / OpenAPI

Status: IMPLEMENTED
Backend: `apps/api/src/main.ts` (`DocumentBuilder`, `SwaggerModule`)
Database: n/a
Tests: zweryfikowane manualnie (dev: `/docs` dostępne; prod: `SWAGGER_ENABLED=false` → 404, potwierdzone w testach Docker)
Opis: pełna specyfikacja z Bearer auth, 13 tagów, `autoTagControllers: false`; domyślnie włączone w dev, wyłączone w produkcji.

### Infrastructure / Docker / Production

Status: PREPARED, nie deployed na realnym serwerze — patrz dokument 15 i §10 poniżej.

## 7. Funkcje planowane wcześniej, ale NIEzaimplementowane

Na podstawie treści zadania użytkownika (lista "do weryfikacji") i analizy
kodu — poniższe elementy **nie istnieją** w repozytorium:

- **Machine Learning** jakiegokolwiek rodzaju — `recommendations.service.ts`
  jest w 100% deterministyczny (wagi + wzory, zero modelu/treningu/biblioteki ML).
- **Diary / Custom Lists** (w stylu Letterboxd) — nie istnieje żaden
  odpowiadający model Prisma ani endpoint.
- **Realny zewnętrzny deployment** na VPS/cloud — nie wykonany (patrz §10).
- Sesje przechowywane w Redis — Redis cacheuje wyłącznie publiczne dane
  TMDB (patrz dokument 12), nie jest używany jako session store.
- Obiektowe storage (S3/Cloudinary) dla avatarów — jest tylko lokalny
  wolumin Docker (patrz dokument 15, §8 oryginalnego zadania użytkownika).

## 8. Funkcje dodane ponad pierwotny scope

Zweryfikowane w kodzie jako istniejące, mimo że nie były w podanej przez
użytkownika "oczekiwanej" liście podstawowej:

- Strony osób (**person/actor/director pages** — `/people/[id]`, pełna
  filmografia).
- **Forgot/reset password** + **change password** + **delete account**.
- **Blocking users** i **Reports** (REVIEW/USER) z kolejką moderacyjną.
- **Spoiler flag** na recenzjach (gate na froncie).
- Pełna **production Docker + Caddy** konfiguracja (reverse proxy, TLS,
  network isolation) — patrz dokument 15.
- **Swagger/OpenAPI** z pełną specyfikacją i Bearer auth.
- Rozszerzone bezpieczeństwo: Helmet, rate limiting per-endpoint, `RolesGuard`
  re-czytający rolę z bazy, SHA-256 hash refresh-tokenów, `timingSafeEqual`.

## 9. Finalny technology stack

| Warstwa | Technologia | Wersja (z `package.json`) |
|---|---|---|
| Frontend framework | Next.js (App Router) | `16.4.2` |
| UI | React | `19.3.0` |
| Język | TypeScript | `^5` (web), `^5.6.0` (api) |
| Styling | Tailwind CSS | `^4` |
| State/data fetching | TanStack Query | `^5.104.1` |
| UI primitives | Radix UI (`react-select`) | `^2.3.8` |
| Backend framework | NestJS | `^10.4.0` |
| ORM | Prisma | `6.19.3` |
| Baza danych | PostgreSQL | `16-alpine` (Docker) |
| Cache | Redis | `7-alpine` (Docker), klient `redis@^6.3.0` |
| Auth | `@nestjs/jwt` `10.2.0`, `passport-jwt` `4.0.1`, `bcrypt` `6.0.0` |
| API docs | `@nestjs/swagger` `8.1.1` |
| Security middleware | `helmet` `^8.3.0`, `@nestjs/throttler` `^6.7.1` |
| Testy backend | Jest `^29.7.0`, Supertest `^7.0.0`, ts-jest |
| Testy frontend/E2E | `@playwright/test` `^1.64.1` |
| Zewnętrzne API | TMDB API (The Movie Database) v3/v4 |
| Konteneryzacja | Docker (multi-stage), Docker Compose |
| Reverse proxy / TLS | Caddy `2-alpine` |
| Monorepo | pnpm workspaces (`pnpm@12.10.1`) |

**Uwaga dot. `packages/shared`**: istnieje w strukturze monorepo
(`packages/shared/src/index.ts`), ale eksportuje jedynie
`CINEORYA_VERSION = '0.1.0'` i nie jest nigdzie realnie importowany — to
nieużywany stub, nie aktywnie wykorzystywana warstwa współdzielonego kodu.
Nie opisywać go w pracy jako funkcjonującej warstwy "shared types/logic".

## 10. Architektura systemu

Pełny opis w dokumencie 08. Skrót:

```
Browser → Next.js (apps/web, SSR+CSR/App Router) → NestJS REST API (apps/api) → PostgreSQL (Prisma)
                                                                    ↘ Redis (cache-aside, TMDB data)
                                                                    ↘ TMDB API (zewnętrzne)

Produkcja (przygotowana, NIE wdrożona na realnym serwerze):
Internet → Caddy (TLS, reverse proxy, :80/:443) → web:3000 / api:3001 → postgres:5432 / redis:6379
```

Modular monolith (jeden proces NestJS, moduły logicznie rozdzielone) —
uzasadnienie w dokumencie 08.

## 11. External integrations

- **TMDB API** — jedyna zewnętrzna integracja. `TmdbService`
  (`apps/api/src/tmdb/tmdb.service.ts`) komunikuje się z `TMDB_API_BASE_URL`
  używając `TMDB_API_TOKEN` (v4 Read Access Token). Token nigdy nie trafia
  do klienta/przeglądarki — wszystkie wywołania idą przez backend.

## 12. Data flow (skrót)

1. Guest przegląda katalog → `GET /movies/popular` → cache-aside Redis →
   TMDB (jeśli cache miss) → znormalizowany DTO (`mappers.ts`).
2. User ocenia tytuł → `MovieCatalogService.findOrCreateMovie(tmdbId, mediaType)`
   lazy-tworzy lokalny wiersz `Movie` (jeśli nie istnieje) → `Rating` zapisany
   w Postgres, powiązany z lokalnym `Movie.id` (nie z `tmdbId` bezpośrednio).
3. Rekomendacje → czytają lokalne `Rating`/`FavoriteMovie`/`WatchlistItem`/
   `Friendship` + wywołują TMDB `discover`/`trending` dla kandydatów.

## 13. Security — skrót (pełny opis: dokument 10)

bcrypt (hasła), JWT access + refresh rotation, HttpOnly+Secure+SameSite=Lax
cookie, SHA-256 hash refresh-tokena w bazie (porównanie `timingSafeEqual`),
`RolesGuard` re-czytający rolę z bazy, Helmet, per-endpoint rate limiting
(`@nestjs/throttler`), globalny `ValidationPipe({ whitelist: true, transform: true })`,
CORS z jednym konkretnym origin + `credentials: true`, Swagger wyłączony
domyślnie w produkcji.

## 14. Testing — skrót (pełny opis: dokument 11)

Zweryfikowane **ponownie w tej sesji** (2026-10-25):

- Unit (Jest, backend): **301/301** passed, 19 test suites.
- Backend E2E (Jest + Supertest): **54/54** passed, 11 test suites.
- Playwright (browser, 3 viewporty): **70 passed / 32 skipped** z 102
  zdefiniowanych testów w 6 plikach (`guest-pages`, `rating-watchlist`,
  `auth-flows`, `friends`, `admin`, `accessibility`) — skip jest zamierzony
  (funkcjonalne flow testowane raz, nie per-viewport).

## 15. Deployment status

- **Production Docker Compose configuration**: DONE —
  `docker-compose.prod.yml`, `apps/api/Dockerfile`, `apps/web/Dockerfile`,
  `Caddyfile`, `scripts/backup-db.sh`/`restore-db.sh`,
  `docs/deployment.md`.
- **Realny zewnętrzny deployment na VPS**: **NIE WYKONANY**. Cała
  konfiguracja była testowana wyłącznie lokalnie (lokalny Docker, domeny
  `localhost`/`api.localhost` z wewnętrznym CA Caddy, nie prawdziwy
  Let's Encrypt). Planowany realny deployment: **luty 2027** (przed obroną).
- **Nie wolno** w pracy pisać "aplikacja została wdrożona publicznie" / "jest
  dostępna pod adresem..." dopóki to się faktycznie nie wydarzy.
