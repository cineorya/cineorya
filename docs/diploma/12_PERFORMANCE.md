# 12 — Wydajność / Redis

> Brak formalnych benchmarków w repozytorium — ten dokument opisuje
> **mechanizm** (co jest cacheowane, jak, z jakim TTL) i daje **propozycję**
> tabeli do ewentualnego pomiaru przez zespół. **Nie wymyślać liczb.**
> Jeśli zespół wykona realny pomiar, wpisać go z opisem metodologii.

## Co jest cacheowane

Wyłącznie **publiczne dane katalogu TMDB**, czytane przez `TmdbController`
(`apps/api/src/tmdb/tmdb.controller.ts`) — nigdy dane użytkownika
(ratings/watchlist/profile zawsze czytane z PostgreSQL bez cache).

## TTL (zweryfikowane w kodzie, stałe `TTL` w `tmdb.controller.ts`)

| Dane | TTL | Endpoint |
|---|---|---|
| Popularne filmy/seriale | 30 min | `GET /movies/popular`, `/tv/popular` |
| Trending | 15 min | `GET /movies/trending` |
| Gatunki | 24 h | `GET /genres` |
| Szczegóły tytułu | 1 h | `GET /movies/:tmdbId`, `/tv/:tmdbId` |
| Szczegóły osoby | 1 h | `GET /people/:tmdbId` |

Uzasadnienie zróżnicowania: trending zmienia się częściej niż popularne
(stąd krótszy TTL), gatunki praktycznie się nie zmieniają (24h), szczegóły
tytułu/osoby są stabilne w skali godzin.

## Cache key strategy

Klucze budowane deterministycznie z parametrów żądania, np.:
`tmdb:movies:popular:${page}`, `tmdb:trending:movies:${window}:${page}`,
`tmdb:movie:${tmdbId}`. Brak kolizji między różnymi stronami/filtrem dzięki
włączeniu parametrów do klucza.

## Cache-aside pattern

`CacheService.getOrSet(key, ttlSeconds, factory)`:
1. `get(key)` → jeśli trafienie, zwróć od razu.
2. W przeciwnym razie wywołaj `factory()` (realne zapytanie do TMDB).
3. Zapisz wynik `set(key, value, ttl)`.
4. Zwróć wynik.

Zaimplementowane w `apps/api/src/cache/cache.service.ts` jako generyczna
metoda — używana identycznie przez wszystkie endpointy `TmdbController`.

## Graceful fallback (brak Redis)

- `onModuleInit`: próba połączenia z limitem 3s (`withTimeout`) — jeśli
  Redis nieosiągalny, `connected = false`, log `warn`, **start API nie
  jest blokowany**.
- `get()`/`set()`/`del()` sprawdzają `connected` przed każdą operacją —
  jeśli `false`, `get()` zwraca `null` (czyli zawsze "miss" → `factory()`
  wykonuje się na każdym żądaniu, de facto wyłączając cache bez błędu).
- `reconnectStrategy: (retries) => Math.min(retries * 200, 5000)` — klient
  Redis (`node-redis`) sam próbuje się odbudować w tle.
- Zdarzenie `'ready'` ustawia `connected = true` z powrotem — bez tego
  nasłuchu cache zostałby wyłączony na zawsze po jednym zerwaniu
  połączenia (realny błąd znaleziony i naprawiony — patrz dokument 11,
  §7).

Pełny test odporności (cold start bez Redis, reconnect): dokument 11, §7.

## Indeksy bazy danych (performance-relevant)

Patrz dokument 07 — indeksy `Rating(movieId, createdAt)`,
`WatchlistItem(userId, status)`, `Friendship(addresseeId, status)` /
`(requesterId, status)`, `Activity(userId, createdAt)`,
`Notification(userId, isRead, createdAt)`, `Report(status, createdAt)`.
Migracja `20261008214950_add_performance_indexes` dedykowana jest
wyłącznie dodaniu tych indeksów — nazwa migracji sama wskazuje na
świadomą optymalizację wykonaną po wstępnej implementacji, nie
"zaprojektowaną z góry".

## Propozycja tabeli pomiarowej (do wypełnienia przez zespół, jeśli wykonają pomiar)

| Scenariusz | Metoda pomiaru | Cache MISS (ms) | Cache HIT (ms) | Przyspieszenie |
|---|---|---|---|---|
| `GET /movies/popular?page=1` | *(np. `curl -w "%{time_total}"`, uruchomione N razy, uśrednione)* | TODO | TODO | TODO |
| `GET /movies/:tmdbId` | | TODO | TODO | TODO |

**Instrukcja**: jeśli zespół wykona taki pomiar, musi opisać: środowisko
(lokalne/Docker/produkcja), liczbę powtórzeń, czy sieć do TMDB była
realna czy mockowana, i oznaczyć wynik jako "rzeczywisty wynik
konkretnego testu wykonanego dnia X", nie generalizować na "cache jest
13x szybszy" bez takiego opisu. **Żadna liczba nie została zmierzona w
ramach przygotowania tego pakietu — tabela jest pusta celowo.**
