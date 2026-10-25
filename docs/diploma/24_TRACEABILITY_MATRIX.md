# 24 — Macierz śledzenia (Requirement → Use Case → Implementation → Test → Status)

> Pełny opis każdego WF: dokument 05. Pełny opis use case'ów: dokument 06,
> §1. Ten dokument **łączy** wszystkie warstwy w jedną tabelę — główny
> dowód dla obrony, że wymagania z Metodyki zostały faktycznie
> zrealizowane, nie tylko zadeklarowane.

| Req. ID | Use Case (dok. 06) | Backend | Frontend | DB model | Test | Rysunek (dok. 14) | Status |
|---|---|---|---|---|---|---|---|
| WF-01 | UC4 Rejestracja | `auth.controller.ts`/`auth.service.ts` | `/register` | `User` | `test/auth.e2e-spec.ts` | — | IMPLEMENTED |
| WF-02 | UC5 Logowanie | `auth.controller.ts` | `/login` | `User` | `test/auth.e2e-spec.ts` | — | IMPLEMENTED |
| WF-03 | (część UC5) Odświeżenie sesji | `auth.controller.ts` | `auth-context.tsx`/`api.ts` | `User.refreshTokenHash` | `test/auth.e2e-spec.ts` | — | IMPLEMENTED |
| WF-04 | (część UC5) Wylogowanie | `auth.controller.ts` | `auth-context.tsx` | `User.refreshTokenHash` | `test/auth.e2e-spec.ts`, `auth-flows.spec.ts` | — | IMPLEMENTED |
| WF-05 | Reset hasła | `auth.service.ts` | `/forgot-password`, `/reset-password` | `User.passwordResetTokenHash` | `test/password-reset.e2e-spec.ts` | — | IMPLEMENTED |
| WF-06 | Zmiana hasła | `auth.service.ts` | `/settings` | `User.passwordHash` | unit | Rys. "Settings" | IMPLEMENTED |
| WF-07 | Usunięcie konta | `users.controller.ts` | `/settings` | `User` (cascade) | unit | Rys. "Settings" | IMPLEMENTED |
| WF-08 | UC1 Przeglądanie katalogu | `tmdb.controller.ts` | `/movies`, `/tv` | — (proxy) | `tmdb.controller.spec.ts`, `guest-pages.spec.ts` | Rys. "Katalog filmów" | IMPLEMENTED |
| WF-09 | UC1 | `tmdb.controller.ts` | `/tv` | — | `guest-pages.spec.ts` | — | IMPLEMENTED |
| WF-10 | UC1 Szczegóły tytułu | `tmdb.controller.ts` | `/movies/[id]`, `/tv/[id]` | `Movie` (jeśli lokalna interakcja) | `guest-pages.spec.ts` | Rys. "Szczegóły filmu" | IMPLEMENTED |
| WF-11 | UC2 Wyszukiwanie | `tmdb.controller.ts` | `/search` | — | `guest-pages.spec.ts` | — | IMPLEMENTED |
| WF-12 | UC1 Filtrowanie | `tmdb.controller.ts` | `/movies`, `/tv` filtry | — | manualne QA | — | IMPLEMENTED |
| WF-13 | UC3 Strony osób | `tmdb.controller.ts` | `/people/[id]` | — | `guest-pages.spec.ts` | Rys. "Person page" | IMPLEMENTED |
| WF-14 | (wsparcie dla UC1) | `tmdb.controller.ts` | filtr gatunków | — | manualne QA | — | IMPLEMENTED |
| WF-15 | UC6 Ocena tytułu | `ratings.controller.ts`/`ratings.service.ts` | `rating-panel.tsx` | `Rating` | `ratings.service.spec.ts`, `test/ratings.e2e-spec.ts`, `rating-watchlist.spec.ts` | Rys. "Wielokryterialna ocena" | IMPLEMENTED |
| WF-16 | UC6 (edycja/usunięcie) | `ratings.controller.ts` | `rating-panel.tsx` | `Rating` | `test/ratings.e2e-spec.ts` | — | IMPLEMENTED |
| WF-17 | (publiczny widok UC6) | `ratings.controller.ts` | movie/tv details page | `Rating` | `test/ratings.e2e-spec.ts` | — | IMPLEMENTED |
| WF-18 | Spoiler gate | `Rating.containsSpoiler` | review display component | `Rating` | `rating-watchlist.spec.ts` (spoiler test) | — | IMPLEMENTED |
| WF-19 | UC7 Watchlist | `watchlist.controller.ts` | `/watchlist`, watchlist components | `WatchlistItem` | `watchlist.service.spec.ts`, `test/watchlist.e2e-spec.ts` | Rys. "Watchlist" | IMPLEMENTED |
| WF-20 | UC7 (postęp TV) | `watchlist.controller.ts` | watchlist components | `WatchlistItem.currentSeason/Episode` | `rating-watchlist.spec.ts` (TV test) | Rys. "Watchlist" | IMPLEMENTED |
| WF-21 | UC7 (usunięcie) | `watchlist.controller.ts` | watchlist components | `WatchlistItem` | `test/watchlist.e2e-spec.ts` | — | IMPLEMENTED |
| WF-22 | UC8 Favorites | `users.controller.ts` | favorite components | `FavoriteMovie` | `users.service.spec.ts` | — | IMPLEMENTED |
| WF-23 | (publiczny profil) | `users.controller.ts` | `/users/[username]` | `User` | `users.service.spec.ts` | Rys. "Profil" | IMPLEMENTED |
| WF-24 | UC9 Avatar | `users.controller.ts` | `/profile/edit` | `User.avatarUrl` | manualne QA, Docker persistence test | Rys. "Profil" | IMPLEMENTED |
| WF-25 | UC9 Ulubione gatunki | `users.controller.ts` | `/profile/edit` | `User.favoriteGenreIds` | `users.service.spec.ts` | — | IMPLEMENTED |
| WF-26 | UC10 Zaproszenie | `friends.controller.ts` | `/friends` | `Friendship` | `test/friends.e2e-spec.ts`, `friends.spec.ts` | Rys. "Friends" | IMPLEMENTED |
| WF-27 | UC10 Akceptacja/odrzucenie | `friends.controller.ts` | `/friends` | `Friendship` | `test/friends.e2e-spec.ts` | — | IMPLEMENTED |
| WF-28 | UC10 (lista/usunięcie) | `friends.controller.ts` | `/friends` | `Friendship` | `test/friends.e2e-spec.ts` | — | IMPLEMENTED |
| WF-29 | UC11 Activity feed | `feed.controller.ts` | feed components | `Activity` | manualne QA | Rys. "Friends Activity Feed" | IMPLEMENTED |
| WF-30 | UC12 Blokowanie | `blocks.controller.ts` | profile/friends UI | `Block` | `blocks.service.spec.ts` | — | IMPLEMENTED |
| WF-31 | (status relacji) | `users.controller.ts` | `/users/[username]` | `Friendship`/`Block` | manualne QA | — | IMPLEMENTED |
| WF-32 | UC13 Zgłoszenie | `reports.controller.ts` | report dialog | `Report` | `reports.service.spec.ts` | Rys. "Panel admina — reports" | IMPLEMENTED |
| WF-33 | UC14 Rekomendacje | `recommendations.controller.ts`/`.service.ts` | `/recommendations` | (czyta `Rating`/`FavoriteMovie`/`WatchlistItem`/`Friendship`) | `recommendations.service.spec.ts`, `test/recommendations.e2e-spec.ts` | Rys. "Recommendations" | IMPLEMENTED |
| WF-34 | UC15 Powiadomienia (lista) | `notifications.controller.ts` | `/notifications` | `Notification` | `test/notifications.e2e-spec.ts` | Rys. "Notifications" | IMPLEMENTED |
| WF-35 | UC15 (oznacz/usuń) | `notifications.controller.ts` | `/notifications` | `Notification` | `test/notifications.e2e-spec.ts` | — | IMPLEMENTED |
| WF-36 | UC20 Statystyki | `admin.controller.ts` | `/admin` | (agregacja) | `test/admin.e2e-spec.ts` | Rys. "Admin dashboard" | IMPLEMENTED |
| WF-37 | UC16 Użytkownicy/role | `admin.controller.ts` | `/admin/users` | `User.role` | `test/admin.e2e-spec.ts`, `admin.spec.ts` | Rys. "Admin" | IMPLEMENTED |
| WF-38 | UC17 Moderacja recenzji | `admin.controller.ts` | `/admin/reviews` | `Rating` | `test/admin.e2e-spec.ts` | — | IMPLEMENTED |
| WF-39 | UC18 Reports | `admin.controller.ts` | `/admin/reports` | `Report` | `test/admin.e2e-spec.ts` | — | IMPLEMENTED |
| WF-40 | UC19 Tytuły | `admin.controller.ts` | `/admin/titles` | `Movie` | `test/admin.e2e-spec.ts` | — | IMPLEMENTED |
| WF-41 | (dokumentacja API) | `main.ts` (Swagger) | — | — | manualna weryfikacja 404 w prod | Rys. "Swagger" | IMPLEMENTED |
| WF-42 | (operacyjne) Health check | `app.controller.ts` | — | — | manualne testy Docker | Rys. "docker compose ps" | IMPLEMENTED |

## Wymagania niefunkcjonalne → dowód

| Req. ID | Dowód realizacji | Test/weryfikacja |
|---|---|---|
| WN-01 Security | dokument 10 (pełna tabela threat/mechanism) | `auth.e2e-spec.ts`, manualne nagłówki HTTP |
| WN-02 Performance | dokument 12 (TTL, cache-aside) | kod `tmdb.controller.ts`; brak formalnego benchmarku |
| WN-03 Responsywność | 3 viewporty Playwright | `playwright.config.ts`, `expectNoHorizontalOverflow` |
| WN-04 Graceful degradation | `cache.service.ts` | cold-start test bez Redis (dokument 11, §7) |
| WN-05 Maintainability | 16 modułów NestJS + App Router | struktura katalogów |
| WN-06 Testability | 301 unit / 54 E2E / 70 Playwright | dokument 11 |
| WN-07 Deployment portability | Dockerfiles + docker-compose.prod.yml | dokument 15 |

## Jak używać tej tabeli na obronie

Jeśli recenzent zapyta "pokaż, że wymaganie X zostało zrealizowane" —
odpowiedź to: (1) use case z dokumentu 06, (2) konkretny plik backend/
frontend, (3) model bazy danych, (4) nazwa testu, który to pokrywa. Ta
tabela daje wszystkie cztery odpowiedzi w jednym miejscu.
