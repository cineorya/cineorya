# 13 — Wskazówki do rozdziału Realizacja (per moduł)

> Zasada: **małe, istotne fragmenty kodu** (kilka–kilkanaście linii), nigdy
> strony listingów. Każdy fragment musi ilustrować konkretną decyzję
> inżynierską, nie być tylko "oto jak wygląda kontroler".

## Auth

- **Co opisać**: flow rejestracji/logowania, rotację refresh tokena, hash
  SHA-256 refresh-tokena (nie bcrypt — i **dlaczego**), reset hasła z
  generyczną odpowiedzią.
- **Pliki**: `apps/api/src/auth/auth.service.ts`, `auth.controller.ts`,
  `strategies/jwt.strategy.ts`.
- **Screenshot/diagram**: sequence diagram login+refresh (dokument 06, §5).
- **Co jest inżynierskie**: decyzja o SHA-256 dla refresh tokenów vs.
  bcrypt dla haseł (uzasadnienie w dokumencie 10, §4); `timingSafeEqual`
  przy porównaniu hashów.
- **Czego NIE wklejać**: całego `auth.service.ts` (280+ linii) — wybrać
  fragment `issueTokens()` + `hashRefreshToken()`.

## TMDB / katalog

- **Co opisać**: wzorzec cache-aside + normalizacja (mappers.ts) + lazy
  tworzenie lokalnego `Movie`.
- **Pliki**: `apps/api/src/tmdb/tmdb.controller.ts` (TTL stałe),
  `movie-catalog.service.ts` (`findOrCreateMovie`).
- **Diagram**: sequence diagram "Ocena filmu" (dokument 06, §6) — pokazuje
  moment lazy-create.
- **Co jest inżynierskie**: `(tmdbId, mediaType)` jako compound identity
  (dokument 07) — dobry przykład "nieoczywistej" decyzji modelowania danych.
- **Czego NIE wklejać**: pełnych `mappers.ts` (mapowanie pól TMDB jest
  mechaniczne, nieciekawe do pokazania).

## Ratings

- **Co opisać**: 5 kryteriów, unikalność `(userId, movieId)`, spoiler gate
  jako flaga UI (nie cenzura treści).
- **Pliki**: `schema.prisma` (model `Rating`), `ratings.service.ts`,
  `apps/web/src/components/rating/rating-panel.tsx`.
- **Screenshot**: panel oceny (dokument 14).
- **Co jest inżynierskie**: `@@index([movieId, createdAt])` jako osobny
  indeks od unique `(userId, movieId)` — dobry przykład zrozumienia
  leftmost-prefix w indeksach złożonych (dokument 07).

## Watchlist

- **Co opisać**: trzy statusy + opcjonalne `currentSeason/currentEpisode`
  tylko dla seriali.
- **Pliki**: `watchlist.service.ts`, `apps/web/src/components/watchlist/`.
- **Screenshot**: widok watchlist z serialem w statusie WATCHING.

## Users / Favorites / Avatars

- **Co opisać**: upload avatara (multer), lokalny storage + ograniczenia
  (dokument 15, §8), favorites jako niezależna lista od ratings/watchlist.
- **Pliki**: `users.controller.ts` (`uploadAvatar`),
  `avatar-upload.config.ts`.
- **Co jest inżynierskie**: decyzja "Docker volume, nie S3" dla skali
  single-server — świadomy, uzasadniony trade-off (dokument 15), nie
  przeoczenie.

## Friends / Activity

- **Co opisać**: normalizacja par `Friendship` (`userAId`/`userBId` vs.
  `requesterId`/`addresseeId`) — **to jest jeden z najlepszych przykładów
  inżynierskiego myślenia w projekcie**, warto poświęcić mu osobny
  akapit.
- **Pliki**: `schema.prisma` (komentarz przy modelu `Friendship`),
  `friends.service.ts`.
- **Diagram**: sequence diagram "Zaproszenie do przyjaźni" (dokument 06, §7).

## Recommendations

- **Co opisać**: to powinien być **najdłuższy** fragment rozdziału
  Realizacja — pełny opis w dokumencie 09, tu tylko wskazówka które
  fragmenty kodu pokazać.
- **Pliki**: `calculateContentScore`, `calculateCollaborativeScore`,
  `calculateSocialScore`, `calculateFinalScore` (4 krótkie, samodzielne
  funkcje — idealne do pokazania w pracy jako listing).
- **Czego NIE wklejać**: `loadUserContext()`/`getSocialData()` (długie
  zapytania Prisma, mniej interesujące inżynierskie niż same wzory score).

## Notifications

- **Co opisać**: relacja `actor` z `onDelete: SetNull` vs. `user` z
  `Cascade` — dlaczego to rozróżnienie (dokument 07).
- **Pliki**: `schema.prisma` (komentarz przy modelu `Notification`).

## Reports / Block

- **Co opisać**: "exactly one of `reportedRatingId`/`reportedUserId`"
  wymuszane w serwisie, nie w bazie — ograniczenie Prisma, dobry przykład
  do dyskusji trade-offs (dokument 08).
- **Pliki**: `reports.service.ts`.

## Admin

- **Co opisać**: `RolesGuard` re-czytający rolę z bazy, nie z JWT payloadu
  — konkretna decyzja bezpieczeństwa z jasnym uzasadnieniem (dokument 10,
  §12).
- **Pliki**: `admin/guards/roles.guard.ts` (cały plik ma tylko ~55 linii —
  można pokazać w całości).

## Redis / Cache

- **Co opisać**: cache-aside + graceful degradation + reconnect — i
  **realny bug, który to wykryło** (dokument 11, §7) — bardzo dobry
  materiał na rozdział testowy/realizacji łącznie.
- **Pliki**: `cache.service.ts`.

## People (strony osób)

- **Co opisać**: dodane ponad pierwotny zakres (dokument 01, §8) — strony
  cast/crew z filmografią, proxy z TMDB `people/:tmdbId`.
- **Pliki**: `tmdb.controller.ts` (`getPersonDetails`), `apps/web/src/app/people/[id]`.

## Frontend architecture

- **Co opisać**: App Router (routing plikowy), TanStack Query (cache
  zapytań po stronie klienta), wzorzec "access token w pamięci + silent
  refresh po 401" (`auth-context.tsx`, `api.ts`).
- **Pliki**: `apps/web/src/lib/api.ts`, `auth-context.tsx`.
- **Co jest inżynierskie**: silent refresh — `authRequest()` w `api.ts`
  automatycznie próbuje jednego odświeżenia tokena po 401 przed
  zwróceniem błędu do UI, więc wygasły access token jest niewidoczny dla
  użytkownika (chyba że refresh też zawiedzie).
- **Czego NIE wklejać**: pełnych komponentów stron (`page.tsx`) — to
  głównie markup/layout, nieciekawe inżyniersko.

## Ogólna zasada dla całego rozdziału

Każdy pokazany fragment kodu powinien odpowiadać na pytanie "jaką decyzję
to ilustruje?", nie "jak wygląda ten endpoint". Jeśli fragment jest
standardowym CRUD bez nieoczywistej decyzji — nie wklejać go, opisać
słownie w 1–2 zdaniach.
