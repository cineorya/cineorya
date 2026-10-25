# 10 — Bezpieczeństwo (realne mechanizmy)

> Format: Threat / Mechanism / Implementation / Verification. Zweryfikowane
> w kodzie — **nie twierdzimy, że aplikacja jest "w 100% bezpieczna"**;
> sekcja "Ograniczenia" na końcu jest obowiązkową częścią tego rozdziału.

## 1. Hasła — bcrypt

- **Threat**: wyciek bazy danych ujawniający hasła w postaci czytelnej.
- **Mechanism**: hashowanie z solą, wolne obliczeniowo (odporność na
  brute-force/rainbow tables).
- **Implementation**: `bcrypt.hash(password, 10)` (`PASSWORD_SALT_ROUNDS = 10`,
  `auth.service.ts`). Hasło nigdy nie jest logowane ani zwracane w
  odpowiedzi API (`sanitizeUser()` usuwa `passwordHash`).
- **Verification**: `auth.service.spec.ts`, `test/auth.e2e-spec.ts`
  (rejestracja → sprawdzenie, że odpowiedź nie zawiera hasha).

## 2. JWT access token

- **Threat**: nieautoryzowany dostęp do zasobów użytkownika.
- **Mechanism**: krótkożyjący (`JWT_ACCESS_EXPIRES_IN`, domyślnie `15m`)
  token podpisany `JWT_ACCESS_SECRET`, weryfikowany przez `JwtStrategy`
  (`passport-jwt`) na każdym chronionym endpoincie.
- **Implementation**: `apps/api/src/auth/strategies/jwt.strategy.ts`,
  `AccessTokenPayload { sub, email, role }`.
- **Verification**: `test/auth.e2e-spec.ts` (401 bez/z nieprawidłowym
  tokenem), wszystkie testy E2E chronionych endpointów.

## 3. Refresh token rotation + HttpOnly cookie

- **Threat**: kradzież długożyjącego tokena (XSS, przechwycenie) → trwały
  dostęp do konta.
- **Mechanism**: refresh token (`JWT_REFRESH_EXPIRES_IN`, domyślnie `7d`)
  nigdy nie dotyka JavaScriptu — ustawiany jako `HttpOnly` cookie. Każde
  użycie (`POST /auth/refresh`) generuje **nową** parę tokenów (rotacja) i
  **nadpisuje** hash w bazie — stary refresh token przestaje działać od
  razu po użyciu.
- **Implementation**: `AuthService.issueTokens()` + `setRefreshTokenHash()`,
  cookie ustawiane w `auth.controller.ts` z `httpOnly: true`,
  `secure: process.env.NODE_ENV === 'production'`, `sameSite: 'lax'`,
  `path: '/auth'`.
- **Verification**: manualny test w sesji produkcyjnej Docker (realny
  Chromium przez Playwright) — potwierdzone `httpOnly: true, secure: true,
  sameSite: "Lax", path: "/auth"` po `register`/`login`; refresh po
  logout zwraca 401.

## 4. SHA-256 hash refresh-tokena w bazie (nie plaintext)

- **Threat**: wyciek bazy danych ujawniający aktywne refresh tokeny.
- **Mechanism**: w bazie przechowywany jest tylko `sha256(refreshToken)`
  (`User.refreshTokenHash`), nigdy sam token. Przy weryfikacji: hash
  przychodzącego tokena porównywany z zapisanym hashem.
- **Implementation**: `hashToken()` (SHA-256, nie bcrypt — refresh token
  jest wysokoentropijnym JWT, nie ludzkim hasłem; bcrypt obcinałby go po
  72 bajtach, co unieważniłoby rotację), `refreshTokenMatchesHash()`
  używa `crypto.timingSafeEqual` (odporność na timing attack przy
  porównaniu).
- **Verification**: przegląd kodu `auth.service.ts`; `test/auth.e2e-spec.ts`.

## 5. `jti` w refresh payload

- **Mechanism**: `RefreshTokenPayload { sub, jti: randomUUID() }` — unikalny
  identyfikator tokena przy każdym wydaniu (choć aktualna implementacja nie
  prowadzi osobnej listy unieważnionych `jti` — unieważnienie działa przez
  nadpisanie `refreshTokenHash`, patrz ograniczenia niżej).

## 6. CORS

- **Threat**: żądania z nieautoryzowanych originów odczytujące/zmieniające
  dane z wykorzystaniem cookie ofiary.
- **Mechanism**: dokładnie jeden dozwolony origin (`WEB_APP_URL`),
  `credentials: true` — **bez wildcard**.
- **Implementation**: `app.enableCors({ origin: process.env.WEB_APP_URL ?? 'http://localhost:3000', credentials: true })`
  w `main.ts`.
- **Verification**: manualny test produkcyjnego Docker — nagłówek
  `Access-Control-Allow-Origin` odzwierciedla jedynie skonfigurowany
  `WEB_APP_URL`.

## 7. Helmet

- **Threat**: szereg typowych ataków przeglądarkowych (clickjacking,
  MIME-sniffing, brak HSTS itd.).
- **Mechanism**: domyślne nagłówki Helmet, z dwoma jawnymi odstępstwami:
  `contentSecurityPolicy: false` (API nie serwuje własnego HTML — CSP dla
  stron HTML nie ma tu zastosowania) i
  `crossOriginResourcePolicy: { policy: 'cross-origin' }` (frontend na innym
  originie musi móc załadować `<img>` z `/uploads/avatars/...`).
- **Implementation**: `app.use(helmet({...}))` w `main.ts`.
- **Verification**: manualny test nagłówków HTTP przez `curl -i` na
  uruchomionym kontenerze produkcyjnym (`X-Frame-Options`,
  `Strict-Transport-Security`, `X-Content-Type-Options` obecne).

## 8. Rate limiting (`@nestjs/throttler`)

- **Threat**: brute-force logowania/rejestracji, spam resetowania hasła,
  nadmierne obciążenie API.
- **Mechanism**: globalny limit 120 żądań/min/IP (`ThrottlerModule.forRoot`),
  nadpisany per-endpoint ostrzejszymi limitami: login/register 5/min,
  refresh 10/min, request/reset hasła 5/godzinę.
- **Implementation**: `app.module.ts` (`ThrottlerGuard` jako `APP_GUARD`),
  `auth.controller.ts` (`@Throttle(AUTH_THROTTLE)` itd.).
- **Verification**: przegląd kodu; manualne 429 po przekroczeniu limitu
  (potwierdzone wcześniej w ramach QA — nagłówki `X-RateLimit-*` widoczne
  w odpowiedziach `/auth/register`).

## 9. `ValidationPipe`

- **Threat**: nieprawidłowe/złośliwe dane wejściowe (mass assignment,
  nieoczekiwane pola, złe typy).
- **Mechanism**: globalny `ValidationPipe({ whitelist: true, transform: true })`
  — odrzuca/odfiltrowuje pola nieobjęte DTO, konwertuje typy.
- **Implementation**: `main.ts`, DTO z dekoratorami `class-validator` w
  każdym module (`dto/*.dto.ts`).
- **Verification**: testy E2E wysyłające nieprawidłowe payloady (np.
  rejestracja bez wymaganego pola → 400).

## 10. Prisma i SQL Injection

- **Threat**: SQL injection przez dane wejściowe użytkownika.
- **Mechanism**: Prisma Client generuje parametryzowane zapytania — kod
  **nie zawiera** żadnego `$queryRawUnsafe`/konkatenacji SQL ze stringów
  użytkownika (zweryfikowane grep po repo — jedyne `$queryRaw` to
  `SELECT 1` w health check, bez parametrów użytkownika).
- **Verification**: przegląd kodu (`grep -r "queryRaw" apps/api/src`).

## 11. React escaping / XSS

- **Threat**: wstrzyknięcie skryptu przez treść generowaną przez
  użytkownika (recenzje, nazwy użytkowników).
- **Mechanism**: React domyślnie escapuje wszystkie wartości renderowane w
  JSX — kod frontendu **nie używa** `dangerouslySetInnerHTML` dla treści
  pochodzącej od użytkownika (do zweryfikowania grepem przez zespół przy
  pisaniu tego rozdziału, jeśli wymagany dowód negatywny).
- **Verification**: przegląd kodu komponentów renderujących recenzje/nazwy
  użytkowników.

## 12. `RolesGuard` — autoryzacja admina

- **Threat**: eskalacja uprawnień / nieaktualna rola w starym tokenie.
- **Mechanism**: `RolesGuard` **nie** czyta roli z payloadu JWT — zawsze
  odpytuje bazę o aktualną rolę użytkownika. Zmiana roli (np. odebranie
  uprawnień admina) działa natychmiast, bez czekania na wygaśnięcie
  wydanego wcześniej tokena.
- **Implementation**: `apps/api/src/admin/guards/roles.guard.ts`.
- **Verification**: `roles.guard.spec.ts`, `test/admin.e2e-spec.ts` (403
  dla nie-admina na endpointach `/admin/*`).

## 13. Reset hasła / change password / delete account

- **Threat (reset)**: enumeracja kont przez różną odpowiedź dla istniejącego
  i nieistniejącego emaila.
- **Mechanism**: `requestPasswordReset` zwraca **identyczną** generyczną
  odpowiedź niezależnie od tego, czy email istnieje; token resetu (32 B
  losowości, SHA-256 hash w bazie, TTL 30 min) jest jednorazowy.
- **Mechanism (change/reset)**: obie operacje zerują `refreshTokenHash`
  — wszystkie inne sesje są unieważniane po zmianie hasła.
- **Implementation**: `auth.service.ts` (`requestPasswordReset`,
  `resetPassword`, `changePassword`).
- **Verification**: `test/password-reset.e2e-spec.ts`.

## 14. Secrets / zmienne środowiskowe

- **Threat**: wyciek sekretów (JWT secrets, hasło DB, token TMDB) przez
  repozytorium/obraz Docker/logi.
- **Mechanism**: żaden realny secret nie jest commitowany (`.gitignore`
  blokuje `.env*` poza `.env.example`/`.env.prod.example`); Dockerfile nie
  kopiuje `.env`; startup logi API nie wypisują wartości sekretów (jedynie
  informację o migracjach i porcie — zweryfikowane manualnie w
  `docker logs`).
- **Verification**: pełne skanowanie historii Git (`git log --all
  --diff-filter=A --name-only`) — potwierdzone brak jakiegokolwiek
  realnego `.env`/`.env.prod`/pliku klucza prywatnego w historii
  repozytorium (wykonane podczas przygotowania tego pakietu, 2026-10-25).

## 15. Swagger wyłączony w produkcji

- **Threat**: publiczne ujawnienie struktury API ułatwiające rekonesans
  atakującemu.
- **Mechanism**: `SWAGGER_ENABLED` domyślnie `false`, gdy
  `NODE_ENV=production` i nie ustawiono jawnie; `/docs` i `/docs-json`
  zwracają 404.
- **Verification**: manualny test na uruchomionym kontenerze produkcyjnym
  (`curl -k https://api.localhost/docs` → 404).

## 16. Izolacja sieciowa Docker (produkcja)

- **Threat**: bezpośredni dostęp do bazy danych/cache z internetu.
- **Mechanism**: `postgres`/`redis`/`api`/`web` nie publikują żadnego portu
  na hosta — tylko Caddy (`80`/`443`). Zweryfikowane próbą połączenia z
  hosta na port `5432`/`6379`/`3000`/`3001` (connection refused).
- **Implementation/Verification**: patrz dokument 15.

## Ograniczenia (obowiązkowa część tego rozdziału)

- **Brak dedykowanej listy unieważnionych `jti`** — unieważnienie refresh
  tokena działa wyłącznie przez nadpisanie jednego `refreshTokenHash` per
  użytkownik, co oznacza *jedną aktywną sesję refresh na konto* (drugie
  logowanie na innym urządzeniu nadpisuje hash poprzedniej sesji —
  **świadomy, ale wart wymienienia trade-off**, nie "wielosesyjność z
  możliwością selektywnego wylogowania z jednego urządzenia").
- **Brak dwuczynnikowej autentykacji (2FA)**.
- **Brak CSP** (Content-Security-Policy) — uzasadnione tym, że API nie
  serwuje HTML, ale frontend (Next.js) nie ma własnej, jawnie
  skonfigurowanej polityki CSP poza domyślną Next.js.
- **Rate limiting jest per-IP** — nie chroni przed rozproszonym atakiem z
  wielu adresów IP.
- **Brak formalnego audytu bezpieczeństwa / testu penetracyjnego** —
  powyższe mechanizmy są zweryfikowane funkcjonalnie (testy jednostkowe/
  E2E, manualna inspekcja), nie przez zewnętrzny pentest.
- Lokalny test produkcyjnego Docker używał **wewnętrznego CA Caddy**
  (self-signed), nie realnego certyfikatu Let's Encrypt — realne TLS na
  publicznej domenie nie zostało jeszcze zweryfikowane (patrz dokument 15).
