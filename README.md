# Cineorya

Cineorya to platforma webowa do katalogowania, wyszukiwania, oceniania i rekomendowania
filmów oraz seriali. Projekt dyplomowy: uproszczone połączenie możliwości serwisów IMDb,
Letterboxd i Trakt.tv.

> **Instrukcja uruchomienia:** [INSTRUKCJA_URUCHOMIENIA.md](INSTRUKCJA_URUCHOMIENIA.md) —
> cała aplikacja jedną komendą w Dockerze.

## Główne funkcje

- rejestracja i logowanie użytkowników (JWT + refresh token);
- reset zapomnianego hasła przez link e-mail;
- profile użytkowników;
- katalog filmów i seriali (dane z TMDB API);
- wyszukiwanie i filtrowanie;
- strona filmu / serialu;
- ocena wielokryterialna (fabuła, gra aktorska, efekty wizualne, muzyka, ogólne
  wrażenie) w skali 1–10;
- recenzje tekstowe;
- watchlista i statusy oglądania;
- śledzenie postępu oglądania seriali;
- system znajomych i feed aktywności znajomych;
- rekomendacje;
- prosty panel administratora;
- cache Redis dla publicznego katalogu TMDB.

## Stos technologiczny

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query
**Backend:** Node.js, NestJS, TypeScript, REST API
**Baza danych:** PostgreSQL, Prisma ORM
**Uwierzytelnianie:** JWT, refresh token, Passport.js, bcrypt
**Bezpieczeństwo:** Helmet (nagłówki bezpieczeństwa), rate limiting (`@nestjs/throttler`)
**Dane o filmach:** TMDB API
**Infrastruktura:** Redis, Swagger/OpenAPI, Docker/Docker Compose, Jest, Playwright

## Architektura

Monolit modułowy. Monorepo oparte na pnpm workspaces:

```
cineorya/
├── apps/
│   ├── web/        # frontend Next.js (http://localhost:3000)
│   └── api/        # backend NestJS (http://localhost:3001)
│       └── prisma/ # schemat Prisma i migracje
├── packages/
│   └── shared/      # wspólne typy/narzędzia dla web i api
├── docs/
├── docker-compose.local.yml  # cała aplikacja w Dockerze (instrukcja uruchomienia)
├── docker-compose.yml        # lokalny PostgreSQL 16 + Redis 7 (tryb deweloperski)
├── docker-compose.prod.yml   # wdrożenie produkcyjne na serwer
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

Przepływ danych:

```
Next.js (web)
    ↓
NestJS (api)
    ↓               ↘
PostgreSQL        Redis (cache katalogu TMDB)
                       ↓
                     TMDB API
```

Redis pełni rolę **niekrytycznej** warstwy cache-aside wyłącznie dla często
odczytywanych, rzadko zmieniających się publicznych danych katalogu TMDB
(popularne/trendujące/gatunki/szczegóły filmu lub serialu) — zob. `apps/api/src/cache`.
Dane osobowe (uwierzytelnianie, profil, oceny, watchlista, powiadomienia, panel admina)
nigdy nie są cache'owane. Gdy Redis jest niedostępny, API działa normalnie, tylko bez
cache — zob. sekcję „Redis” poniżej.

## Uruchomienie lokalne

Najprostszy sposób (wymagany tylko Docker) opisano w
**[INSTRUKCJA_URUCHOMIENIA.md](INSTRUKCJA_URUCHOMIENIA.md)**. Poniżej — tryb
deweloperski.

### Wymagania

- Node.js 20 lub nowszy (zalecany 24 LTS)
- pnpm (`corepack enable` lub `npm install -g pnpm`)
- Docker (dla lokalnego PostgreSQL i Redis)

### Instalacja zależności

```bash
pnpm install
```

### Baza danych

Skopiuj pliki konfiguracyjne (jeśli jeszcze ich nie ma):

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

W `apps/api/.env` uzupełnij `TMDB_API_TOKEN` (zob. instrukcję uruchomienia, punkt 2).

Uruchom lokalny PostgreSQL + Redis i zastosuj migracje:

```bash
pnpm db:up        # uruchamia PostgreSQL 16 i Redis 7 w Dockerze
pnpm db:migrate   # tworzy/stosuje migracje Prisma
pnpm db:generate  # generuje Prisma Client
```

Pozostałe komendy bazy danych:

```bash
pnpm db:down     # zatrzymuje PostgreSQL i Redis
pnpm db:studio   # otwiera Prisma Studio
```

### Tryb deweloperski

W dwóch osobnych terminalach:

```bash
pnpm dev:api   # NestJS  — http://localhost:3001
pnpm dev:web   # Next.js — http://localhost:3000
```

Sprawdzenie połączenia backendu z PostgreSQL i Redis: `GET http://localhost:3001/health`.

### Budowanie

```bash
pnpm build
```

### Testy

```bash
pnpm test        # testy jednostkowe backendu (Jest)
pnpm test:e2e    # testy integracyjne API (wymagają bazy)
```

Testy przeglądarkowe (Playwright) — zob. instrukcję uruchomienia, punkt 5.

## Redis

Redis służy jako niekrytyczny cache dla często odczytywanych danych katalogu TMDB
(`GET /movies/popular`, `/tv/popular`, `/movies/trending`, `/genres` oraz szczegóły
konkretnego filmu/serialu po `tmdbId`). Cache'owana jest już znormalizowana odpowiedź
w formacie Cineorya, a nie surowy JSON z TMDB — dzięki temu wewnętrzny format TMDB może
się zmieniać bez wpływu na strukturę cache.

Unieważnianie to prosty TTL (30 minut dla popularnych, 15 minut dla trendujących,
1 godzina dla szczegółów filmu/serialu, 24 godziny dla listy gatunków), bez złożonego
unieważniania opartego na zdarzeniach. Dane osobowe (uwierzytelnianie, `/users/me`,
oceny/watchlista bieżącego użytkownika, powiadomienia, endpointy admina) nigdy nie są
cache'owane, a Redis nie jest używany jako magazyn sesji.

Gdy Redis jest niedostępny (kontener nie działa lub przestał działać w trakcie) — API
działa dalej: zapytania trafiają bezpośrednio do TMDB, w logach pojawia się ostrzeżenie
(`CacheService`), a żaden endpoint nie zwraca błędu tylko z powodu niedostępności Redis.
`GET /health` osobno pokazuje stan Redis (`"redis": "up" | "down"`), nie wpływając na
ogólny `status`, który zależy wyłącznie od PostgreSQL.

Sprawdzenie ręczne:

```bash
docker compose exec redis redis-cli KEYS "tmdb:*"
docker compose exec redis redis-cli TTL "tmdb:movies:popular:1"
docker compose stop redis   # API działa dalej, tylko bez cache
docker compose start redis  # ponowne połączenie wymaga restartu procesu backendu
```

## Bezpieczeństwo

### Rate limiting

Wszystkie endpointy są chronione globalnym limitem zapytań (`@nestjs/throttler`,
domyślnie 120 zapytań/min na adres IP). Endpointy uwierzytelniania, podatne na ataki
brute-force, mają ostrzejsze limity:

- `POST /auth/login`, `POST /auth/register` — 5 zapytań/min;
- `POST /auth/refresh` — 10 zapytań/min;
- `POST /auth/request-password-reset`, `POST /auth/reset-password` — 5 zapytań/godz.

Po przekroczeniu limitu API zwraca `429 Too Many Requests`, a interfejs wyświetla
komunikat z prośbą o odczekanie.

### Nagłówki bezpieczeństwa

Włączony jest [Helmet](https://helmetjs.github.io/) (`X-Content-Type-Options`,
`X-Frame-Options`, `Strict-Transport-Security` itd.). CSP jest celowo wyłączone —
API nie zwraca HTML, tylko JSON i pliki statyczne z `/uploads`.

### Reset hasła

`POST /auth/request-password-reset` → `POST /auth/reset-password` — pełny przepływ
z jednorazowym tokenem (przechowywany jest wyłącznie jego hash, ważność 30 minut),
który po zmianie hasła unieważnia wszystkie bieżące sesje. Odpowiedź na
`request-password-reset` jest zawsze taka sama, niezależnie od tego, czy adres e-mail
istnieje w systemie — z odpowiedzi API nie da się więc ustalić, czy dany adres jest
zarejestrowany.

**Ważne:** projekt nie korzysta z prawdziwego dostawcy poczty (SMTP/SendGrid/Resend
itp.) — wykracza to poza zakres pracy dyplomowej. Zamiast wysyłki `MailService`
(`apps/api/src/mail/mail.service.ts`) zapisuje link resetujący w logach backendu:

```
[MailService] [DEV EMAIL] Password reset requested for user@example.com. Reset link: http://localhost:3000/reset-password?token=...
```

W wersji produkcyjnej wystarczy zastąpić implementację `sendPasswordResetEmail`
wywołaniem prawdziwego dostawcy — pozostała część przepływu (generowanie tokenu,
hashowanie, weryfikacja, unieważnianie sesji) jest gotowa i przetestowana.

## Panel administratora

Dostęp do `/admin` (frontend) i `/admin/*` (backend) wymaga roli `ADMIN`. Domyślnie
każdy rejestrujący się użytkownik otrzymuje rolę `USER` — publicznego endpointu do
nadawania uprawnień administratora nie ma i celowo nie będzie (ze względów
bezpieczeństwa).

Aby nadać rolę pierwszemu administratorowi, zarejestruj zwykłego użytkownika przez
`/register`, a następnie wykonaj (baza musi działać i być dostępna pod `DATABASE_URL`):

```bash
pnpm admin:promote user@example.com
```

Skrypt (`apps/api/scripts/promote-admin.js`) łączy się bezpośrednio z PostgreSQL przez
Prisma Client i ustawia `role = ADMIN` dla użytkownika o podanym adresie. Nie jest
częścią builda aplikacji i nie jest dostępny przez HTTP — to wyłącznie narzędzie
deweloperskie. (W wariancie Docker z instrukcji uruchomienia rolę nadaje się komendą
SQL — zob. INSTRUKCJA_URUCHOMIENIA.md, punkt 4.)

Backend przy każdym żądaniu do `/admin/*` sprawdza aktualną rolę w bazie, a nie rolę
zapisaną w wydanym już access tokenie. Aby frontend pokazał zakładkę **Admin**,
wystarczy odświeżyć stronę.

## Produkcyjny stos Docker

Osobny od środowiska deweloperskiego stos produkcyjny: `web` (serwer Next.js
standalone) → `api` (build produkcyjny NestJS) → `postgres` / `redis`, wszystko
w kontenerach, bez `pnpm dev` / `nest start --watch` / `next dev`. Plik
`docker-compose.prod.yml` jest **niezależny** od `docker-compose.yml` (ten pozostaje
narzędziem deweloperskim dla `postgres` + `redis`) i używa własnej nazwy projektu
Compose (`cineorya-prod`), dzięki czemu oba stosy mogą działać jednocześnie bez
konfliktów kontenerów i wolumenów.

> Do uruchomienia aplikacji na jednym komputerze (bez domeny) służy
> `docker-compose.local.yml` — zob. INSTRUKCJA_URUCHOMIENIA.md. Plik
> `docker-compose.prod.yml` jest przeznaczony dla prawdziwego serwera z domeną.

### Uruchomienie

```bash
cp .env.prod.example .env.prod
# uzupełnij .env.prod prawdziwymi wartościami — innymi niż w deweloperskim .env!
# (losowe POSTGRES_PASSWORD / JWT_ACCESS_SECRET / JWT_REFRESH_SECRET, np. przez
#  `openssl rand -base64 48`, oraz własny TMDB_API_TOKEN)

docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

Logi:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod logs -f
```

Zatrzymanie:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod down
# dodaj -v, aby usunąć także wolumeny (dane postgres + przesłane pliki) —
# tylko do czystego testu „od zera”, nie w codziennej pracy.
```

Stos zawiera `caddy` jako jedyny punkt wejścia — publikowane są tylko porty `80`/`443`.
`web`/`api`/`postgres`/`redis` nie są w ogóle publikowane na hosta (tylko `expose`),
są dostępne wyłącznie wewnątrz sieci Docker po nazwach DNS. Domeny dla Caddy pochodzą
z `WEB_DOMAIN`/`API_DOMAIN` w `.env.prod` — zob. `Caddyfile`. Przy lokalnym teście bez
prawdziwej domeny (`WEB_DOMAIN=localhost`) Caddy automatycznie używa własnego
wewnętrznego CA zamiast Let's Encrypt (zob. `docs/deployment.md`, sekcja „Lokalny test”).

`NEXT_PUBLIC_API_URL` jest wbudowywany w bundle klienta na etapie **budowania** obrazu
`web` (przez `build.args` w `docker-compose.prod.yml`) — musi to być adres dostępny
z przeglądarki użytkownika (`https://api.<domena>`), a nie nazwa hosta znana tylko
w sieci Docker (`http://api:3001` nie zostanie rozwiązany przez przeglądarkę).

### Czym stos produkcyjny różni się od deweloperskiego

- `prisma migrate deploy` zamiast `prisma migrate dev` — stosuje istniejące migracje,
  niczego nie generuje i nie wypełnia bazy danymi automatycznie.
- `SWAGGER_ENABLED=false` domyślnie — `/docs` i `/docs-json` są niedostępne (404).
- Ciasteczko refresh: `Secure=true` (włączane automatycznie przy `NODE_ENV=production`),
  bez `Domain` (host-only dla `API_DOMAIN`). Na prawdziwej domenie bez HTTPS przeglądarka
  nie zapisze tego ciasteczka — stąd obowiązkowy TLS przez Caddy.
- Przesłane awatary są przechowywane w osobnym nazwanym wolumenie Docker
  (`cineorya_api_uploads`), a nie w ulotnej warstwie kontenera — przetrwają przebudowę
  i restart `api`.

### Ciasteczka / CORS przy frontendzie i API na różnych subdomenach

Docelowy układ produkcyjny: frontend pod `https://cineorya.app`, API pod
`https://api.cineorya.app` — różne originy, ale ta sama domena rejestrowalna
(`cineorya.app`), więc przeglądarka traktuje je jako **same-site** (choć nie
same-origin). Ma to znaczenie dla `SameSite=Lax`: reguła Lax blokuje ciasteczka tylko
w żądaniach **cross-site** — w żądaniach cross-origin, ale same-site (dokładnie nasz
przypadek: `fetch` z `cineorya.app` do `api.cineorya.app`) ciasteczko jest wysyłane
normalnie. Dlatego:

- `Domain=.cineorya.app` na ciasteczku **nie jest potrzebne** — żądanie refresh zawsze
  trafia do `api.cineorya.app`, któremu wystarcza ciasteczko host-only (takie ustawia
  obecny kod).
- Frontend musi wysyłać żądania z `credentials: 'include'` — tak jest już
  w `apps/web/src/lib/api.ts` (wszystkie wywołania API).
- CORS: `origin` = dokładna wartość `WEB_APP_URL` (jedna konkretna wartość, bez
  wildcard), `credentials: true` — tak jest już w `apps/api/src/main.ts`.
- Gdyby frontend i API były w **różnych** domenach rejestrowalnych (a nie subdomenach
  jednej domeny), żądania byłyby cross-site i przeglądarka nie wysyłałaby ciasteczek
  `SameSite=Lax`; konieczne byłoby `SameSite=None` (wymaga `Secure`, które już jest) —
  obecny układ (subdomeny jednej domeny) tego nie wymaga.

## Wdrożenie produkcyjne (VPS)

Instrukcja krok po kroku dla wdrożenia na serwer VPS (Hetzner lub podobny) z Caddy,
DNS, firewallem, kopiami zapasowymi i listą kontrolną po wdrożeniu — zob.
**[`docs/deployment.md`](docs/deployment.md)**.
