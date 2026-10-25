# 05 — Tabela wymagań (funkcjonalnych i niefunkcjonalnych)

Wszystkie wymagania poniżej zweryfikowane względem realnej implementacji —
status `IMPLEMENTED` oznacza istniejący, działający kod + testy. Kolumna
„Dowód implementacji” wskazuje konkretny plik/endpoint.

## Wymagania funkcjonalne

| ID | Nazwa | Aktor | Opis | Priorytet | Status | Sposób realizacji | Dowód implementacji | Weryfikacja |
|---|---|---|---|---|---|---|---|---|
| WF-01 | Rejestracja | Guest | Utworzenie konta (email, username, hasło) | Must | IMPLEMENTED | `POST /auth/register`, bcrypt hash | `auth.controller.ts:50`, `auth.service.ts` | `test/auth.e2e-spec.ts` |
| WF-02 | Logowanie | Guest | Logowanie email+hasło, zwrot access token + refresh cookie | Must | IMPLEMENTED | `POST /auth/login` | `auth.controller.ts:62` | `test/auth.e2e-spec.ts` |
| WF-03 | Odświeżenie sesji | User | Rotacja access/refresh tokena przez HttpOnly cookie | Must | IMPLEMENTED | `POST /auth/refresh` | `auth.controller.ts:74` | `test/auth.e2e-spec.ts`, manualny test cold-start Docker |
| WF-04 | Wylogowanie | User | Unieważnienie refresh tokena (`refreshTokenHash = null`) | Must | IMPLEMENTED | `POST /auth/logout` | `auth.service.ts` | `test/auth.e2e-spec.ts`, `auth-flows.spec.ts` |
| WF-05 | Reset hasła (zapomniane) | Guest | Token z TTL 30 min, generyczna odpowiedź niezależnie od istnienia emaila | Should | IMPLEMENTED | `POST /auth/request-password-reset`, `POST /auth/reset-password` | `auth.service.ts` | `test/password-reset.e2e-spec.ts` |
| WF-06 | Zmiana hasła | User | Zmiana hasła z aktualnej sesji, invaliduje inne sesje | Should | IMPLEMENTED | `PATCH /users/me` (current/new password) lub dedykowany endpoint | `auth.service.ts: changePassword` | unit test |
| WF-07 | Usunięcie konta | User | Trwałe usunięcie konta i powiązanych danych (cascade) | Could | IMPLEMENTED | `DELETE /users/me` | `users.controller.ts:68` | unit test |
| WF-08 | Katalog filmów — popular/trending | Guest | Lista popularnych/trending filmów z TMDB | Must | IMPLEMENTED | `GET /movies/popular`, `GET /movies/trending` | `tmdb.controller.ts` | `tmdb.controller.spec.ts`, `guest-pages.spec.ts` |
| WF-09 | Katalog seriali — popular | Guest | Lista popularnych seriali | Must | IMPLEMENTED | `GET /tv/popular` | `tmdb.controller.ts` | `guest-pages.spec.ts` |
| WF-10 | Szczegóły filmu/serialu | Guest | Pełne dane tytułu (opis, obsada, gatunki) | Must | IMPLEMENTED | `GET /movies/:tmdbId`, `GET /tv/:tmdbId` | `tmdb.controller.ts` | `guest-pages.spec.ts` |
| WF-11 | Wyszukiwanie | Guest | Wyszukiwanie filmów/seriali/osób | Must | IMPLEMENTED | `GET /search`, `GET /search/people` | `tmdb.controller.ts:122,134` | `guest-pages.spec.ts` |
| WF-12 | Filtrowanie/discover | Guest | Filtrowanie katalogu wg gatunku itp. | Should | IMPLEMENTED | `GET /discover` | `tmdb.controller.ts:156` | manualne QA |
| WF-13 | Strony osób (cast/crew) | Guest | Profil osoby + filmografia | Should | IMPLEMENTED | `GET /people/:tmdbId` | `tmdb.controller.ts:143` | `guest-pages.spec.ts` |
| WF-14 | Lista gatunków | Guest | Słownik gatunków TMDB | Could | IMPLEMENTED | `GET /genres` | `tmdb.controller.ts:178` | manualne QA |
| WF-15 | Wielokryterialna ocena | User | Ocena 5 kryteriów + recenzja + spoiler flag | Must | IMPLEMENTED | `POST /ratings` | `ratings.controller.ts:38` | `ratings.service.spec.ts`, `test/ratings.e2e-spec.ts`, `rating-watchlist.spec.ts` |
| WF-16 | Edycja/usunięcie oceny | User | `PATCH`/`DELETE` własnej oceny | Must | IMPLEMENTED | `PATCH /ratings/:id`, `DELETE /ratings/:id` | `ratings.controller.ts:70,81` | `test/ratings.e2e-spec.ts` |
| WF-17 | Publiczne oceny/recenzje tytułu | Guest | Lista recenzji + agregat (rating summary) | Must | IMPLEMENTED | `GET /movies/:tmdbId/ratings`, `.../rating-summary` | `ratings.controller.ts:89,101` | `test/ratings.e2e-spec.ts` |
| WF-18 | Spoiler gate | Guest | Recenzja ze spoilerem domyślnie ukryta, odkrywana na żądanie | Should | IMPLEMENTED | `Rating.containsSpoiler` + frontend reveal UI | `rating-watchlist.spec.ts` (test "spoiler review is hidden until revealed") |
| WF-19 | Watchlist — dodanie/status | User | PLANNED/WATCHING/WATCHED | Must | IMPLEMENTED | `POST /watchlist`, `PATCH /watchlist/:id` | `watchlist.controller.ts:37,69` | `test/watchlist.e2e-spec.ts` |
| WF-20 | Postęp sezonu/odcinka (TV) | User | `currentSeason`/`currentEpisode` dla WATCHING | Should | IMPLEMENTED | `WatchlistItem.currentSeason/currentEpisode` | `rating-watchlist.spec.ts` (test "TV show through WATCHING") |
| WF-21 | Usunięcie z watchlist | User | `DELETE /watchlist/:id` | Must | IMPLEMENTED | `watchlist.controller.ts:78` | `test/watchlist.e2e-spec.ts` |
| WF-22 | Favorites | User | Dodanie/usunięcie tytułu z ulubionych | Should | IMPLEMENTED | `POST/DELETE /users/me/favorites` | `users.controller.ts:110,117` | `users.service.spec.ts` |
| WF-23 | Profil publiczny | Guest | Publiczny profil (`username`, oceny, favorites) | Should | IMPLEMENTED | `GET /users/:username` | `users.controller.ts:141` | `users.service.spec.ts` |
| WF-24 | Avatar | User | Upload avatara (multer, lokalny storage) | Should | IMPLEMENTED | `POST /users/me/avatar` | `users.controller.ts:79`, `avatar-upload.config.ts` | manualne QA, Docker persistence test |
| WF-25 | Ulubione gatunki | User | Jawne ustawienie `favoriteGenreIds` jako sygnał rekomendacji | Should | IMPLEMENTED | `PATCH /users/me` | `users.controller.ts:58` | `users.service.spec.ts` |
| WF-26 | Zaproszenie do przyjaźni | User | Wysłanie/anulowanie zaproszenia | Must | IMPLEMENTED | `POST /friends/requests` | `friends.controller.ts:36` | `test/friends.e2e-spec.ts`, `friends.spec.ts` |
| WF-27 | Akceptacja/odrzucenie zaproszenia | User | `PATCH .../accept`, `.../reject` | Must | IMPLEMENTED | `friends.controller.ts:64,77` | `test/friends.e2e-spec.ts` |
| WF-28 | Lista znajomych / usunięcie | User | `GET /friends`, `DELETE /friends/:id` | Must | IMPLEMENTED | `friends.controller.ts:82,87` | `test/friends.e2e-spec.ts` |
| WF-29 | Activity feed | User | Aktywność znajomych (oceny, watchlist, favorites) | Should | IMPLEMENTED | `GET /feed` | `feed.controller.ts:20` | manualne QA |
| WF-30 | Blokowanie użytkownika | User | Blokada + usunięcie istniejącej przyjaźni | Should | IMPLEMENTED | `POST/DELETE /users/:username/block` | `blocks.controller.ts:34,43` | `blocks.service.spec.ts` |
| WF-31 | Status przyjaźni z użytkownikiem | User | Sprawdzenie relacji (none/pending/friends/blocked) | Could | IMPLEMENTED | `GET /users/:username/friendship-status` | `users.controller.ts:156` | manualne QA |
| WF-32 | Zgłoszenie recenzji/użytkownika | User | Report z powodem (`ReportReason`) | Should | IMPLEMENTED | `POST /reports` | `reports.controller.ts:20` | `reports.service.spec.ts` |
| WF-33 | Rekomendacje | User | Hybrydowe (content+collaborative+social) z fallbackiem | Must | IMPLEMENTED | `GET /recommendations` | `recommendations.controller.ts:20` | `recommendations.service.spec.ts`, `test/recommendations.e2e-spec.ts` |
| WF-34 | Powiadomienia — lista/unread count | User | Lista + licznik nieprzeczytanych | Should | IMPLEMENTED | `GET /notifications`, `GET /notifications/unread-count` | `notifications.controller.ts:31,37` | `test/notifications.e2e-spec.ts` |
| WF-35 | Powiadomienia — oznacz/usuń | User | `PATCH .../read`, `.../read-all`, `DELETE` | Should | IMPLEMENTED | `notifications.controller.ts:45,50,55,61` | `test/notifications.e2e-spec.ts` |
| WF-36 | Panel admina — statystyki | Admin | Agregowane statystyki systemu | Should | IMPLEMENTED | `GET /admin/stats` | `admin.controller.ts:44` | `test/admin.e2e-spec.ts` |
| WF-37 | Panel admina — użytkownicy/role | Admin | Lista, zmiana roli, usunięcie użytkownika | Must | IMPLEMENTED | `admin.controller.ts:49,54,59,68` | `test/admin.e2e-spec.ts`, `admin.spec.ts` |
| WF-38 | Panel admina — moderacja recenzji | Admin | Lista + usunięcie recenzji | Should | IMPLEMENTED | `admin.controller.ts:74,79` | `test/admin.e2e-spec.ts` |
| WF-39 | Panel admina — reports | Admin | Lista + zmiana statusu reportu | Should | IMPLEMENTED | `admin.controller.ts:85,90` | `test/admin.e2e-spec.ts` |
| WF-40 | Panel admina — tytuły | Admin | Import/edycja lokalnych tytułów katalogu | Could | IMPLEMENTED | `admin.controller.ts:95,100,105` | `test/admin.e2e-spec.ts` |
| WF-41 | Dokumentacja API (Swagger) | Developer | Interaktywna specyfikacja OpenAPI | Could | IMPLEMENTED | `GET /docs`, `/docs-json` (tylko dev/`SWAGGER_ENABLED=true`) | `main.ts` | manualna weryfikacja 404 w produkcji |
| WF-42 | Health check | Operator | Status DB/Redis | Should | IMPLEMENTED | `GET /health` | `app.controller.ts`, `app.service.ts` | manualne testy Docker (cold start, Redis down) |

## Wymagania niefunkcjonalne

| ID | Nazwa | Opis | Mierzalna weryfikacja |
|---|---|---|---|
| WN-01 | Security | Hasła hashowane (bcrypt), refresh tokeny hashowane (SHA-256) i porównywane w czasie stałym, CORS ograniczony do jednego originu, rate limiting per-endpoint, nagłówki Helmet, `ValidationPipe` z `whitelist: true` | Przegląd kodu wg dokumentu 10; testy `auth.e2e-spec.ts`; manualna weryfikacja nagłówków HTTP i 404 dla `/docs` w produkcji |
| WN-02 | Performance (cache) | Dane katalogu TMDB cache'owane w Redis z TTL (30 min popular / 15 min trending / 24h genres / 1h details/person) | Kod `tmdb.controller.ts` (stałe `TTL`); brak formalnego benchmarku — patrz dokument 12 |
| WN-03 | Responsywność | UI działa na desktop (1440px), tablet (768px), mobile (375px) | Playwright, 3 projekty viewportów (`playwright.config.ts`), test `expectNoHorizontalOverflow` |
| WN-04 | Dostępność/graceful degradation | Niedostępność Redis nie przerywa działania API (fallback na TMDB) | `cache.service.ts` (connect timeout 2s, reconnect strategy), zweryfikowane testem cold-start bez Redis (dokument 11) |
| WN-05 | Maintainability | Architektura modularna (16 modułów NestJS, App Router po stronach frontendu) | Struktura katalogów `apps/api/src/*`, `apps/web/src/app/*` |
| WN-06 | Testability | Pokrycie testami jednostkowymi, E2E API i E2E browser | 301 unit / 54 E2E / 70 Playwright (zweryfikowane 2026-10-25 — patrz dokument 11) |
| WN-07 | Deployment portability | Aplikacja działa identycznie w kontenerach Docker (dev i produkcja), niezależnie od hosta | `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml`; zweryfikowane lokalnie (dokument 15) |

**Uwaga metodologiczna**: każde WN ma kolumnę weryfikacji wskazującą
konkretny mechanizm/test — zgodnie z wymogiem, żadne wymaganie
niefunkcjonalne nie jest opisane jedynie słowem "szybkie"/"bezpieczne" bez
wyjaśnienia, co to oznacza i jak to zmierzono/zweryfikowano.
