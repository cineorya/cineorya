# 11 — Testowanie i weryfikacja

> Liczby testów zweryfikowane **ponownie, uruchomieniem testów**, podczas
> przygotowania tego pakietu (2026-10-25). Realne znalezione błędy
> poniżej mają wskazane źródło (commit/kod) — żaden nie jest wymyślony.

## Aktualne liczby testów (zweryfikowane 2026-10-25)

| Grupa | Narzędzie | Liczba | Suites/pliki |
|---|---|---|---|
| Unit (backend) | Jest | **301 passed / 301** | 19 suites |
| Backend E2E/API | Jest + Supertest | **54 passed / 54** | 11 suites |
| Browser E2E | Playwright | **70 passed / 32 skipped** (102 zdefiniowane w 6 plikach × 3 viewporty) | `guest-pages`, `rating-watchlist`, `auth-flows`, `friends`, `admin`, `accessibility` |

Skip w Playwright jest **zamierzony**: wiele scenariuszy funkcjonalnych
(np. pełny flow logowania) testowane są raz (`Desktop-1440`), nie
powtarzane na `Tablet-768`/`Mobile-375`, bo nie testują layoutu — tylko
scenariusze jawnie związane z layoutem/responsywnością uruchamiane są na
wszystkich trzech viewportach.

## 1. Unit tests

**Cel**: weryfikacja logiki poszczególnych serwisów w izolacji (mocki
Prisma/zależności).
**Narzędzie**: Jest + ts-jest.
**Zakres**: wszystkie serwisy backendu (`*.service.spec.ts`),
`roles.guard.spec.ts`, kontrolery z logiką (`app.controller.spec.ts`,
`tmdb.controller.spec.ts`).
**Przykładowy scenariusz**: `recommendations.service.spec.ts` —
weryfikacja `calculateContentScore`/`calculateCollaborativeScore`/
`calculateSocialScore`/`calculateFinalScore` dla konkretnych wejść.
**Oczekiwany wynik**: zwrócona wartość score odpowiada wzorowi z dokumentu
09.
**Rzeczywisty wynik**: 301/301 passed.
**Wniosek**: logika biznesowa (w tym matematyka rekomendacji) jest
zweryfikowana niezależnie od bazy danych i HTTP.

## 2. Backend E2E / API tests

**Cel**: weryfikacja pełnego stosu backendu (HTTP → kontroler → serwis →
realna testowa baza Postgres) bez mockowania Prisma.
**Narzędzie**: Jest + Supertest, osobny `jest-e2e.json` config.
**Zakres**: `auth`, `password-reset`, `ratings`, `watchlist`, `friends`,
`notifications`, `admin`, `recommendations`, `users`, `cache`, `app`
(11 plików `test/*.e2e-spec.ts`).
**Przykładowy scenariusz**: `test/admin.e2e-spec.ts` — zwykły użytkownik
próbujący wywołać `GET /admin/stats` → oczekiwane 403; żądanie z kontem
`ADMIN` → 200 z realnymi danymi z bazy.
**Rzeczywisty wynik**: 54/54 passed.
**Wniosek**: autoryzacja oparta na roli działa end-to-end na realnej
bazie, nie tylko w izolowanym teście jednostkowym guarda.

## 3. Browser / Playwright tests

**Cel**: weryfikacja realnego UI w przeglądarce (Chromium) na trzech
szerokościach ekranu, z realnymi kontami QA (`qa_user_a`, `qa_user_b`,
`qa_admin`, przez `storageState` — bez logowania przez UI w każdym teście,
żeby nie przekroczyć rate limitu logowania).
**Narzędzie**: `@playwright/test`.
**Zakres**: guest pages (brak console errors/horizontal overflow), rating+
review+spoiler reveal, watchlist (film i serial z sezonem/odcinkiem),
dwuosobowy flow friends/activity-feed/notifications/block, wszystkie
strony admina na każdym viewporcie + kontrola dostępu, strona 404,
keyboard/a11y (tab order, widoczny focus, Escape-to-close, accessible
names).
**Przykładowy scenariusz**: `rating-watchlist.spec.ts` — utworzenie oceny
z recenzją, sprawdzenie że recenzja jest widoczna po przeładowaniu strony,
edycja, usunięcie.
**Rzeczywisty wynik**: 70/70 passed (po naprawie, patrz §7 niżej).
**Wniosek**: UI jest funkcjonalny i responsywny na realnych
szerokościach ekranu, nie tylko "wygląda dobrze" na jednym rozmiarze.

## 4. Manual QA

**Cel**: wykrycie problemów, których zautomatyzowane testy nie obejmują
(wrażenia UX, edge-case'y interakcji).
**Zakres**: pełne przejście przez wszystkie funkcje jako User A, User B,
Admin na żywym środowisku (Postgres + Redis + API + web).
**Rzeczywiste znalezione problemy** (commit `fadcb9d`, `chore: complete
pre-production QA and polish`):
1. Przycisk Logout bez widocznej etykiety na mobile i bez `aria-label`.
2. Dialog zgłoszenia (Report) bez zamykania Escape/kliknięciem w tło, bez
   semantyki `dialog`/`aria-modal`, select powodu bez powiązania z labelką.
3. Wiersze filtrów (Search, Recommendations) mogły przelewać się
   (overflow) przy wąskich szerokościach — brak `flex-wrap`.
4. Długi username mógł przelewać się w linku profilu w headerze.
5. Długie recenzje/biografie bez białych znaków mogły przelewać kontener.

Wszystkie powyższe zostały naprawione w tym samym commicie.

## 5. Security tests

**Cel**: weryfikacja mechanizmów z dokumentu 10.
**Zakres**: rate limiting (429 po przekroczeniu limitu), 401/403 dla
nieautoryzowanych/niewłaściwej roli żądań, Swagger 404 w produkcji,
brak sekretów w logach startowych kontenera.
**Rzeczywisty wynik**: potwierdzone manualnie podczas QA (`fadcb9d`) i
podczas testów produkcyjnego Docker (patrz §8).

## 6. Performance/cache tests

Patrz dokument 12 — testy cache-aside Redis (get/set/TTL), nie formalne
testy obciążeniowe/benchmarki.

## 7. Failure / resilience tests — Redis

**Cel**: sprawdzić, że API nie przestaje działać bez Redis (graceful
degradation) i że cache samo się naprawia po powrocie Redis.

**Problem #1 (realny, naprawiony)** — `CacheService` nigdy nie wracał do
działania po utracie połączenia z Redis: nasłuchiwał tylko zdarzenia
`'error'` (wyłączając cache), nigdy `'ready'` (włączenia z powrotem) — po
jednym krótkim zerwaniu połączenia cache był wyłączony **na zawsze**, do
restartu procesu. *(Źródło: commit `fadcb9d`, potwierdzone manualnie:
zatrzymanie/restart kontenera Redis i obserwacja `/health` `down → up`.)*

**Problem #2 (realny, naprawiony)** — `docker-compose.prod.yml` wymuszał
`depends_on: redis: condition: service_healthy` dla `api`, co było
sprzeczne z architekturą "Redis jako non-critical cache": niedostępny
Redis **blokował start API całkowicie**, mimo że `CacheService` ma własny
mechanizm fallbacku. Naprawione zmianą na `condition: service_started`.
*(Źródło: commit `795b6d9`, `fix: finalize production resilience and
browser tests`.)*

**Test wykonany** (cold start, bez Redis):
1. Zatrzymano cały stack produkcyjny.
2. Uruchomiono tylko PostgreSQL.
3. Redis pozostał celowo niedostępny (`docker compose up --no-deps api`).
4. API osiągnęło status `healthy`.
5. `GET /movies/popular` zwrócił dane (fallback na TMDB).
6. `GET /health` zwrócił `{"status":"ok","database":"up","redis":"down"}`.
7. Uruchomiono Redis.
8. `/health` zmienił się na `redis: "up"` bez restartu API, w logu pojawił
   się wpis `"Redis connection restored — caching re-enabled"`.
9. Kolejne żądanie do `/movies/popular` utworzyło klucz cache w Redisie
   (zweryfikowane `redis-cli KEYS '*'`).

**Wniosek**: architektura "Redis jako disposable cache" jest faktycznie
odporna na awarię Redis — po naprawie obu problemów.

## 8. Production Docker tests

**Cel**: zweryfikować, że konfiguracja produkcyjna (dokument 15) faktycznie
działa, nie tylko "wygląda dobrze" w plikach konfiguracyjnych.

Realne problemy znalezione podczas przygotowywania produkcyjnego Dockera
(zweryfikowane w artefaktach repozytorium — `.dockerignore`,
`apps/api/Dockerfile`, `docker-compose.prod.yml`):

1. **Kolizja nazwy projektu Compose** — pierwsza wersja
   `docker-compose.prod.yml` nie miała jawnego `name:`, więc Docker Compose
   domyślnie użył nazwy katalogu (`cineorya`) — tej samej, co dev
   `docker-compose.yml`. Oba pliki definiują serwisy o nazwie `postgres`/
   `redis`, więc Compose uznał je za **ten samy** logiczny serwis i
   podczas `up` **usunął i odtworzył** dev-kontenery `cineorya-postgres`/
   `cineorya-redis` z konfiguracją produkcyjną. Dane przetrwały (osobny
   wolumin), ale kontenery dev zostały podstawione. Naprawione przez
   jawne `name: cineorya-prod` w `docker-compose.prod.yml`.
2. **Rozdęcie obrazu przez `chown -R`** — `RUN chown -R` po dużym `COPY`
   w tej samej warstwie Docker spowodowało efektywne **zduplikowanie**
   rozmiaru tej warstwy w systemie plików overlay (obraz `api` skoczył z
   ~679 MB do ~1.13 GB). Naprawione przez `COPY --chown=...` (ownership
   ustawiany przy kopiowaniu, nie osobną warstwą).
3. **`tsconfig.build.tsbuildinfo` wyciekający do kontekstu budowania** —
   plik cache przyrostowej kompilacji TypeScript (spoza `dist/`, więc nie
   objęty regułą `**/dist` w `.dockerignore`) powodował, że `tsc`
   uznawał, że "nic się nie zmieniło" i **nie emitował żadnego pliku
   `.js`** do pustego `dist/` w obrazie — `nest build` kończył się
   sukcesem (`exit 0`), ale produkował kontener bez `dist/main.js`.
   Naprawione dodaniem `**/*.tsbuildinfo` do `.dockerignore`.
4. **18 "failing" testów Playwright przez prefetch Next.js** — patrz
   punkt niżej.

### Dlaczego 18 testów Playwright "failowało" na produkcyjnym Dockerze

Next.js w trybie produkcyjnym domyślnie prefetchuje linki (`<Link>`) —
w `next dev` prefetching jest wyłączony, więc to zjawisko nigdy nie
występowało przy wcześniejszych testach wobec dev-serwera. Przeglądarka
poprawnie **anuluje** (`net::ERR_ABORTED`) prefetch wciąż w locie, gdy
test nawiguje dalej — to nie jest błąd aplikacji, tylko różnica
zachowania dev/prod samego frameworka. Test helper (`collectConsoleIssues`
w `e2e-browser/helpers.ts`) flagował **każde** nieudane żądanie jako
błąd, w tym te oczekiwane anulowania.

**Naprawa**: dodano wąski filtr `isExpectedNextjsPrefetchAbort()` —
ignoruje wyłącznie żądania, które są jednocześnie: (a) `net::ERR_ABORTED`
**i** (b) mają parametr zapytania `_rsc` (marker Next.js dla żądań RSC/
prefetch). Każdy inny błąd (4xx/5xx, nieudane ładowanie dokumentu/skryptu/
stylu/obrazu, każdy inny `errorText`) wciąż failuje test. *(Źródło: commit
`795b6d9`.)* Po naprawie: 70/70 passed.

### Test restartu (produkcja)

Zrestartowano wszystkie 4 kontenery (`api`, `web`, `postgres`, `redis`).
Zweryfikowano: dane w bazie zachowane, przesłany wcześniej avatar wciąż
dostępny pod `/uploads/avatars/...`, logowanie wciąż działa, Redis wraca
do stanu `up`.

## Tabela reprezentatywnych scenariuszy testowych

| ID | Obszar | Warunek początkowy | Kroki | Oczekiwany rezultat | Rezultat | Wniosek |
|---|---|---|---|---|---|---|
| T-01 | Auth | Nowy użytkownik | register → login → refresh → reload → logout → refresh | Sesja odtworzona po reload; refresh po logout = 401 | PASS | Rotacja i unieważnienie działają |
| T-02 | Ratings | Użytkownik bez oceny danego tytułu | POST /ratings → reload strony | Ocena widoczna, podsumowanie oceny zaktualizowane | PASS (po fix cache key) | React Query wymaga zgodnych kluczy cache między komponentami |
| T-03 | Redis resilience | Stack produkcyjny, Redis zatrzymany przed startem API | Start API bez Redis → sprawdź /health → start Redis | API healthy, `redis: down` → `redis: up` po starcie Redis, bez restartu API | PASS | Graceful degradation działa end-to-end |
| T-04 | Admin RBAC | Konto zwykłego użytkownika | GET /admin/stats | 403 | PASS | `RolesGuard` blokuje nieautoryzowany dostęp |
| T-05 | Recommendations cold start | Nowe konto bez ocen/znajomych/favoriteGenreIds | GET /recommendations | Lista trending/popular, reason "Trending right now" | PASS | Fallback działa przy braku sygnału |
| T-06 | Production Docker | Pusty wolumin PostgreSQL | `docker compose ... up` | 12/12 migracji zaaplikowanych, rejestracja działa | PASS | `prisma migrate deploy` działa na czystej bazie |
| T-07 | Swagger prod | `SWAGGER_ENABLED=false` | GET /docs, /docs-json | 404 | PASS | Dokumentacja API nie jest eksponowana publicznie |

*(Nie dokumentujemy pojedynczo wszystkich 300+ unit testów — powyższe to
reprezentatywny wybór pokazujący różne warstwy i rodzaje weryfikacji.)*
