# 08 — Architektura systemu

## Architektura logiczna (dev/runtime)

```
Browser
  → Next.js (apps/web) — SSR/CSR hybryda, App Router, TanStack Query po stronie klienta
    → NestJS REST API (apps/api)
      → PostgreSQL (Prisma) — źródło prawdy dla danych użytkownika
      → Redis (cache-aside) — wyłącznie cache publicznych danych TMDB
      → TMDB API (zewnętrzne) — katalog filmów/seriali/osób
```

## Architektura wdrożeniowa (przygotowana, patrz dokument 15)

```
Internet
  → Caddy (TLS, reverse proxy, :80/:443, Let's Encrypt)
    → web (Next.js standalone, :3000, tylko wewnętrzna sieć Docker)
    → api (NestJS, :3001, tylko wewnętrzna sieć Docker)
      → postgres (:5432, tylko wewnętrzna sieć Docker)
      → redis (:6379, tylko wewnętrzna sieć Docker)
```

Źródło: `docker-compose.prod.yml`, `Caddyfile` — zweryfikowane lokalnym
uruchomieniem (domeny `localhost`/`api.localhost`, wewnętrzny CA Caddy),
**nie** wdrożone na realnym serwerze (dokument 15).

## Dlaczego modular monolith, nie microservices

- Jeden proces NestJS obsługuje wszystkie 16 modułów (dokument 01, §5) —
  wspólna baza danych, wspólny deployment, wspólny cykl życia.
- Granice modułów są **logiczne** (osobne katalogi, osobne serwisy/
  kontrolery, jawne importy między modułami — np. `RecommendationsModule`
  importuje `FriendsModule` i `TmdbService`), nie sieciowe.
- Uzasadnienie dla skali projektu: jeden zespół, jedna baza danych, brak
  potrzeby niezależnego skalowania poszczególnych funkcji — rozdzielenie na
  mikroserwisy wprowadziłoby koszt (sieć, discovery, rozproszone
  transakcje) bez odpowiadającej korzyści na tym etapie.
- Trade-off: cały system skaluje się jako jedna jednostka (więcej replik
  całego `api`, nie osobno "tylko moduł ratings"). Przy obecnej skali
  (single-VPS deployment, dokument 15) to nie jest ograniczeniem.

## Separation frontend/backend

Next.js (`apps/web`) i NestJS (`apps/api`) to **dwa niezależne procesy**
komunikujące się wyłącznie przez REST + JSON (nigdy bezpośrednio przez
bazę). Frontend nie ma własnej logiki biznesowej dotyczącej danych — tylko
prezentacja, routing, cache zapytań (TanStack Query) i zarządzanie stanem
sesji (`auth-context.tsx`). Komunikacja: `apps/web/src/lib/api.ts`,
wszystkie żądania z `credentials: 'include'`.

## NestJS modules — wzorzec

Każdy moduł: `*.module.ts` (deklaruje `providers`/`controllers`/`imports`),
`*.controller.ts` (routing + DTO walidacja przez `class-validator`),
`*.service.ts` (logika biznesowa + dostęp do Prisma). Guardy
(`JwtAuthGuard`, `RolesGuard`) i dekoratory (`@Roles()`) są współdzielone
przez moduły, które ich potrzebują (`AdminModule`, każdy endpoint wymagający
autentykacji).

## Data access przez Prisma

`PrismaService` (`apps/api/src/prisma/prisma.service.ts`) to jedyny punkt
dostępu do bazy — żaden moduł nie trzyma własnego połączenia. Prisma Client
jest generowany z `schema.prisma` na etapie `prisma generate` (zarówno w
`pnpm install`, jak i w Dockerfile builder stage — patrz dokument 15).

## Cache-aside (Redis)

Implementowane w `CacheService` (`apps/api/src/cache/cache.service.ts`) —
klasyczny wzorzec cache-aside: `get(key)` → miss → wywołaj `factory()` →
`set(key, value, ttl)`. Używane **wyłącznie** przez `TmdbController` dla
publicznych danych katalogu (nigdy dla danych użytkownika — ratings,
watchlist itd. zawsze czytane z Postgres). Graceful degradation: jeśli
Redis jest nieosiągalny, `CacheService` nie przerywa requestu — zwraca
`null`/pomija zapis, a wywołujący kod po prostu wykonuje `factory()` (czyli
realne zapytanie do TMDB) na każdym żądaniu. Pełny opis: dokument 12.

## TMDB normalization

Surowe odpowiedzi TMDB (różne kształty dla movie/tv/person, pola typu
`snake_case`) są mapowane do wewnętrznych DTO przez `apps/api/src/tmdb/mappers.ts`
— frontend nigdy nie widzi surowego formatu TMDB, tylko ustandaryzowany
kontrakt (`MovieCard`, `PaginatedResult<T>` itd. z `types/catalog.types.ts`).

## Docker networking (produkcja)

`docker-compose.prod.yml` definiuje jedną domyślną sieć Docker (bridge) —
`postgres`/`redis`/`api`/`web` komunikują się po nazwach DNS kontenerów
(np. `DATABASE_URL` wskazuje `postgres`, nie `localhost`). Tylko `caddy`
publikuje porty na hosta (`80`/`443`) — reszta serwisów używa `expose`
(dostępne tylko wewnątrz sieci Docker), zweryfikowane lokalnie próbą
połączenia z hosta na `3000`/`3001`/`5432`/`6379` (connection refused).

## Production volumes

- `cineorya_postgres_prod_data` — dane PostgreSQL, przetrwują restart/
  przebudowę kontenera.
- `cineorya_api_uploads` — przesłane avatary (lokalny filesystem, patrz
  dokument 15 dla analizy ograniczeń tego podejścia).
- `caddy_data` / `caddy_config` — certyfikaty TLS i stan Caddy.

## Trade-offs / ograniczenia rozwiązania

*(ważne na obronę — pytania o ograniczenia są standardowe)*

1. **Modular monolith** skaluje się jako jedna jednostka — brak
   niezależnego skalowania pojedynczych modułów. Akceptowalne dla skali
   projektu; potencjalny punkt rozwoju przy realnym wzroście obciążenia.
2. **Avatar storage** to lokalny wolumin Docker na jednym serwerze — brak
   redundancji/replikacji między serwerami. Wystarczające dla
   single-server deploymentu (dokument 15), wymaga migracji do object
   storage przy horyzontalnym skalowaniu.
3. **Rekomendacje bez uczenia maszynowego** — algorytm (dokument 09) jest
   w pełni deterministyczny i interpretowalny, ale nie uczy się/nie
   adaptuje automatycznie wag w czasie; wagi (`SCORE_WEIGHTS` itd.) są
   ustalone statycznie w kodzie.
4. **Report — "exactly one of" nie jest wymuszone na poziomie bazy**
   (Prisma nie wspiera takiego constraintu deklaratywnie) — reguła żyje
   wyłącznie w `ReportsService`, co jest słabszą gwarancją niż constraint
   bazodanowy (patrz dokument 07).
5. **Brak zero-downtime deployment** — aktualizacja produkcji wymaga
   krótkiego restartu `api`/`web` (dokument 15, §14 oryginalnego zadania).
   Świadomy wybór — Kubernetes/blue-green uznano za niewspółmierne do
   skali projektu dyplomowego.
6. **CORS jest skonfigurowany dla jednego, konkretnego originu** —
   wystarczające dla architektury "jeden frontend, jeden backend", nie
   wsparłoby bez zmian wielu niezależnych frontendów.
