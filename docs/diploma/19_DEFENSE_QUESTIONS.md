# 19 — Pytania na obronę (preparation sheet)

> Krótkie punkty do omówienia, nie esej. Każdy autor powinien umieć
> odpowiedzieć ustnie w 30–60 sekund na podstawie poniższych punktów +
> własnej znajomości kodu, który pisał.

## REST / API design

1. **Dlaczego REST, nie GraphQL?** — prostszy model dla stosunkowo płaskich
   zasobów (users, ratings, movies), mniejszy narzut implementacyjny,
   natywna integracja z `@nestjs/swagger`.
2. **Jak są wersjonowane endpointy?** — obecnie nie są (brak `/v1/` itp.) —
   świadomy brak na tym etapie skali projektu.
3. **Dlaczego `(tmdbId, mediaType)` w URL/identyfikatorach, nie samo
   `tmdbId`?** — kolizje numeracji TMDB między filmami i serialami
   (dokument 07).

## NestJS architecture

4. **Dlaczego modular monolith, nie microservices?** — dokument 08.
5. **Jak działa Dependency Injection w NestJS?** — moduły deklarują
   `providers`, NestJS wstrzykuje przez konstruktor na podstawie typów.
6. **Czym różni się Guard od Pipe od Interceptor?** — Guard decyduje
   dostęp (np. `JwtAuthGuard`, `RolesGuard`), Pipe transformuje/waliduje
   dane wejściowe (`ValidationPipe`), Interceptor otacza wykonanie
   (logowanie, transformacja odpowiedzi) — w Cineorya głównie Guardy i
   Pipe są aktywnie używane.
7. **Jak `RolesGuard` sprawdza uprawnienia?** — re-czyta rolę z bazy, nie
   z JWT (dokument 10, §12).

## Next.js

8. **App Router vs Pages Router?** — Cineorya używa App Router
   (`apps/web/src/app`).
9. **Co to `output: "standalone"` i dlaczego go użyto?** — minimalny,
   samodzielny bundle serwera dla Dockera (dokument 15).
10. **Jak frontend radzi sobie z wygasłym access tokenem?** — silent
    refresh po 401 w `api.ts` (dokument 13, "Frontend architecture").

## TypeScript

11. **Gdzie typy są współdzielone między frontem i backendem?** — **nigdzie
    realnie** — `packages/shared` istnieje w strukturze monorepo, ale nie
    jest używany (dokument 01, §9); typy są niezależnie zdefiniowane w
    `apps/api`/`apps/web`. To uczciwa odpowiedź, nie "mamy shared types".

## PostgreSQL / Prisma

12. **Dlaczego PostgreSQL, nie MongoDB?** — silnie relacyjny model danych
    (wiele FK: users↔ratings↔movies↔friendships), natywne wsparcie dla
    tablic (`Int[]`) użyte dla `genreIds`/`favoriteGenreIds`.
13. **Co to migracje Prisma i czym różni się `migrate dev` od `migrate
    deploy`?** — `dev` generuje i stosuje nowe migracje interaktywnie
    (dev), `deploy` stosuje istniejące migracje bez promptów/generowania —
    jedyny bezpieczny sposób w produkcji (dokument 15).
14. **Jak wygląda cascade delete w Twoim schemacie?** — dokument 07,
    tabela "Cascade rules" — w tym jeden jawny wyjątek (`Notification.actor`
    → `SetNull`).

## Redis

15. **Do czego używany jest Redis w Cineorya?** — wyłącznie cache
    publicznych danych katalogu TMDB (dokument 12), nie sesje.
16. **Co się stanie, jeśli Redis padnie w produkcji?** — API działa dalej,
    cache po prostu "zawsze miss" → request idzie do TMDB (dokument 11, §7).
17. **Jak działa reconnect?** — `node-redis` `reconnectStrategy`, zdarzenie
    `'ready'` przywraca `connected = true` (dokument 12).

## Docker

18. **Dlaczego multi-stage build?** — oddzielenie narzędzi budowania
    (devDependencies, kompilator TS) od finalnego obrazu — mniejszy,
    bezpieczniejszy obraz runtime.
19. **Jaki błąd znalazłeś/-aś podczas pisania Dockerfile i jak go
    naprawiono?** — np. `tsconfig.build.tsbuildinfo` wyciekający do
    kontekstu budowania powodujący zerowy `dist/` (dokument 11, §8).
20. **Dlaczego `COPY --chown`, nie `RUN chown -R`?** — unikanie
    zdublowania rozmiaru warstwy w systemie plików overlay (dokument 11, §8).

## Caddy / reverse proxy

21. **Dlaczego Caddy, nie Nginx?** — automatyczne zarządzanie certyfikatami
    TLS (Let's Encrypt) bez dodatkowej konfiguracji/cronów (certbot).
22. **Jak Caddy wie, które domeny obsłużyć?** — z `Caddyfile`, wartości
    wstrzyknięte z env (`WEB_DOMAIN`/`API_DOMAIN`), nigdy hardkodowane.

## JWT

23. **Czym różni się access token od refresh tokena w Twojej
    implementacji?** — access: krótki TTL (15 min), w nagłówku
    `Authorization`; refresh: długi TTL (7 dni), HttpOnly cookie,
    hashowany w bazie, rotowany przy każdym użyciu.
24. **Co to rotacja refresh tokena i czemu służy?** — każde użycie wydaje
    nową parę i unieważnia starą — ogranicza okno użyteczności
    skradzionego, ale wciąż nieużytego tokena.

## Authentication vs authorization

25. **Jaka jest różnica?** — authentication: "kim jesteś" (JWT,
    weryfikacja tożsamości); authorization: "co możesz zrobić" (`RolesGuard`,
    `Role.USER` vs `Role.ADMIN`).

## Refresh tokens

26. **Dlaczego refresh token jest hashowany SHA-256, nie bcrypt?** —
    wysokoentropijny JWT, nie ludzkie hasło; bcrypt obcina input przy 72
    bajtach (unieważniłoby rotację); SHA-256 + `timingSafeEqual` jest
    wystarczające i szybkie (dokument 10, §4).

## Security (ogólnie)

27. **Jakie są główne ograniczenia bezpieczeństwa tego systemu?** —
    dokument 10, sekcja "Ograniczenia" (brak 2FA, brak listy
    unieważnionych `jti`, brak formalnego pentestu, itd.).
28. **Czy aplikacja jest "w 100% bezpieczna"?** — nie, żaden system nie
    jest — opisać konkretne zrealizowane mechanizmy i ich zakres, nie
    absolutne stwierdzenie.

## CORS

29. **Jak skonfigurowany jest CORS i czemu?** — jeden konkretny origin
    (`WEB_APP_URL`), `credentials: true`, bez wildcard (dokument 10, §6).
30. **Co by się stało, gdyby frontend i API były na różnych domenach
    (nie poddomenach)?** — `SameSite=Lax` cookie nie byłby wysyłany w
    takim cross-site żądaniu — trzeba by przejść na `SameSite=None` +
    `Secure` (README, sekcja o cross-subdomain auth).

## Rate limiting

31. **Jakie limity są skonfigurowane i czemu różne dla różnych
    endpointów?** — globalnie 120/min, login/register 5/min, refresh
    10/min, reset hasła 5/h — endpointy podatne na brute-force/spam mają
    ostrzejsze limity.

## Database indexes

32. **Podaj przykład indeksu, który musiał istnieć osobno od unique
    constraintu i wyjaśnij czemu.** — `Rating(movieId, createdAt)` vs
    unique `(userId, movieId)` — inna kolejność/cel kolumn (dokument 07).

## Relational model

33. **Jak zamodelowana jest przyjaźń między dwoma użytkownikami i
    czemu nie prościej?** — normalizacja par `userAId/userBId` +
    `requesterId/addresseeId` — zapobiega duplikatowi w obu kierunkach
    (dokument 07, "Friendship — normalizacja par").

## UML

34. **Czy wszystkie diagramy odpowiadają finalnemu kodowi?** — tak,
    zbudowane z realnego `schema.prisma` i modułów NestJS (dokument 06).
35. **Dlaczego `MovieCatalogModule` nie ma własnego kontrolera na
    diagramie komponentów?** — jest usługą wewnętrzną, importowaną przez 4
    inne moduły (dokument 06, §3).

## Functional requirements

36. **Ile wymagań funkcjonalnych zostało zrealizowanych?** — 42 (WF-01 do
    WF-42), wszystkie ze statusem IMPLEMENTED (dokument 05).

## Testing

37. **Jaka jest różnica między testem jednostkowym, integracyjnym (E2E
    API) i end-to-end (browser)?** — unit: izolowana logika z mockami;
    E2E API: pełny stos backendu na realnej testowej bazie, bez
    przeglądarki; E2E browser: realny Chromium, realne UI.
38. **Jaki realny błąd wykryły testy, którego nie złapał przegląd kodu?**
    — np. niezgodność wielkości liter w kluczu cache React Query
    (dokument 11, §4) — znaleziony przez Playwright, nie przez code
    review.

## Playwright

39. **Czemu niektóre testy są "skip" na części viewportów?** — testy
    czysto funkcjonalne (np. logowanie) nie muszą się powtarzać per
    rozmiar ekranu — tylko testy layoutu/responsywności (dokument 11).
40. **Co to `storageState` i czemu go użyto?** — zapisany stan
    zalogowanej sesji, żeby uniknąć wielokrotnego logowania przez UI w
    każdym teście (rate limit 5/min na login).

## Unit vs integration vs E2E

41. *(patrz pkt 37 — ta sama odpowiedź w innym sformułowaniu, przygotować
    wariant bez powtarzania się dosłownie)*.

## TMDB integration

42. **Jak dane TMDB trafiają do lokalnej bazy?** — leniwie, tylko przy
    pierwszej interakcji użytkownika z tytułem (`findOrCreateMovie`) —
    katalog przeglądany jako gość nigdy nie trafia do Postgres.

## Recommendations

43. **Czy to jest Machine Learning?** — **nie.** W pełni deterministyczny
    system wag (dokument 09).
44. **Jak dokładnie liczony jest finalny wynik rekomendacji?** — wzór z
    dokumentu 09, §8 — wagi 0.5/0.3/0.2 + tie-break popularności TMDB.

## Collaborative filtering

45. **Jak mierzona jest "podobność" dwóch użytkowników?** — średnia
    różnica ocen na wspólnie ocenionych tytułach, znormalizowana do [0,1]
    (dokument 09, §5).

## Content-based filtering

46. **Jak wybierane są "preferowane gatunki" użytkownika?** — ważona suma
    jawnych `favoriteGenreIds` + gatunków silnie ocenionych/polubionych
    tytułów, top 3 (dokument 09, §3).

## Cold start

47. **Co się dzieje, gdy nowy użytkownik bez historii prosi o
    rekomendacje?** — fallback na TMDB trending/popular (dokument 09, §12).

## Caching

48. **Jakie dane są cache'owane i na jak długo?** — wyłącznie publiczny
    katalog TMDB, TTL 15 min–24h zależnie od typu danych (dokument 12).

## API documentation / Swagger

49. **Czemu Swagger jest wyłączony w produkcji?** — nie eksponować
    publicznie struktury API bez potrzeby (dokument 10, §15); dostępny w
    dev przez `SWAGGER_ENABLED=true`.

## Deployment / project management / team responsibility

50. **Jaki jest aktualny status deploymentu i czemu nie jest "wdrożony
    publicznie"?** — konfiguracja produkcyjna jest przygotowana i
    zweryfikowana lokalnie (Docker + Caddy z wewnętrznym CA); realny VPS +
    domena planowane na luty 2027 (dokument 01, §15; dokument 15).
