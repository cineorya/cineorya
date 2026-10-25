# 15 — Wdrożenie, instalacja, eksploatacja

> ⚠ **Stan na dzień przygotowania dokumentacji (2026-10-25): konfiguracja
> produkcyjna jest DONE i zweryfikowana LOKALNIE. Realny publiczny
> deployment na VPS jest NOT DONE.** Nie mylić tych dwóch stanów w pracy.
> Pełna instrukcja krok po kroku: `docs/deployment.md` w repozytorium
> (osobny plik, techniczny — ten dokument jest jego streszczeniem "do
> pracy dyplomowej").

## Wymagania (requirements)

- Serwer: Ubuntu LTS VPS (przykładowo Hetzner CX33: 4 vCPU / 8 GB RAM /
  ~80 GB SSD) — konfiguracja nie jest specyficzna dla Hetznera.
- Docker Engine + Docker Compose plugin (instalowane na hoście, **bez**
  Node.js/pnpm bezpośrednio — wszystko budowane w kontenerach).
- Domena z dostępem do DNS (dla TLS przez Caddy).

## Repozytorium → kontener

Multi-stage Dockerfiles (`apps/api/Dockerfile`, `apps/web/Dockerfile`):
etap *builder* instaluje pełne zależności (pnpm workspace), generuje
klienta Prisma, kompiluje TypeScript; etap *runner* zawiera tylko
produkcyjny `node_modules` (`pnpm deploy --prod`) + skompilowany kod —
żadnych narzędzi budowania, żadnego `.git`, żadnego dev-only kodu.

## Zmienne środowiskowe

`.env.prod.example` (szablon, bez realnych wartości) — pełna lista w
`docs/deployment.md`. Kluczowe grupy: PostgreSQL credentials, JWT secrets
(generowane osobno od dev, `openssl rand -base64 48`), TMDB token, domeny
(`WEB_DOMAIN`/`API_DOMAIN`/`ACME_EMAIL` dla Caddy), URL-e z `https://`
(`WEB_APP_URL`, `NEXT_PUBLIC_API_URL`), `SWAGGER_ENABLED=false`.

## PostgreSQL

Kontener `postgres:16-alpine`, dane w named volume
`cineorya_postgres_prod_data`, healthcheck `pg_isready`, **nie publikowany
na hosta** (dostępny tylko wewnątrz sieci Docker).

## Redis

Kontener `redis:7-alpine`, bez volume (disposable cache — patrz dokument
12), healthcheck `redis-cli ping`, **nie publikowany na hosta**. API
**nie** blokuje startu na healthy Redis (`condition: service_started`,
nie `service_healthy` — patrz dokument 11, §7 dla historii tej decyzji).

## `prisma migrate deploy`

Kontener `api` wykonuje `prisma migrate deploy` (nigdy `migrate dev`) jako
pierwszy krok `CMD`, przed startem `node dist/main.js`. Zweryfikowane na
**czystym** wolumenie PostgreSQL: wszystkich 12 migracji zaaplikowanych
poprawnie, bez błędów, rejestracja działa od razu po starcie.

## web (Next.js)

`output: "standalone"` w `next.config.ts` — minimalny, samodzielny bundle
serwera (`.next/standalone`), kopiowany do obrazu runtime razem z
`.next/static` i `public/` (standalone nie zawiera ich automatycznie).
`NEXT_PUBLIC_API_URL` wszywany **na etapie budowania** obrazu (build ARG)
— musi być adresem dostępnym z przeglądarki użytkownika, nigdy nazwą
hosta Docker (`http://api:3001` nie jest resolvowalne przez przeglądarkę).

## api (NestJS)

Działa jako skompilowany `dist/main.js` (nigdy `nest start --watch`).
Działa jako użytkownik nie-root w kontenerze.

## Caddy

Jedyny publikowany na hosta serwis (`80`/`443`). Automatycznie uzyskuje i
odnawia certyfikat TLS (Let's Encrypt) dla `WEB_DOMAIN`/`API_DOMAIN`,
automatycznie przekierowuje HTTP→HTTPS. Konfiguracja: `Caddyfile`
(domeny i email czytane z env, nigdy hardkodowane).

**Weryfikacja lokalna** (domeny `localhost`/`api.localhost`): Caddy
rozpoznaje non-public domenę i używa **własnego, wewnętrznego CA**
(self-signed, nie Let's Encrypt) — potwierdzone: HTTPS działa, przekierowanie
HTTP→HTTPS (308), `/health` dostępny, `/docs` zwraca 404. Na realnej
publicznej domenie Caddy automatycznie przełączy się na Let's Encrypt —
**ale to nie zostało jeszcze zweryfikowane na realnym serwerze/domenie**.

## Plan HTTPS (realny serwer)

1. DNS: rekordy A dla `@` i `api` wskazujące na publiczny IP VPS.
2. Weryfikacja resolucji DNS **przed** startem Caddy (inaczej ACME
   HTTP-01 challenge zawiedzie i może wejść w rate-limit Let's Encrypt).
3. Start stacku — Caddy automatycznie uzyskuje certyfikat.

## Volumes

- `cineorya_postgres_prod_data` — dane bazy.
- `cineorya_api_uploads` — przesłane avatary.
- `caddy_data` / `caddy_config` — certyfikaty i stan Caddy.

Wszystkie przetrwują `docker compose ... up -d`/`build`/`restart` —
zweryfikowane testem restartu (dokument 11, §8).

## Avatar persistence

Avatary przechowywane lokalnie w kontenerze `api`, pod wolumenem Docker
(`cineorya_api_uploads`) — **wystarczające dla deploymentu na jednym
serwerze**, zweryfikowane: upload → restart kontenera → plik wciąż
dostępny pod `/uploads/avatars/...`. Przy przyszłym horyzontalnym
skalowaniu (wiele instancji `api`/wiele serwerów) wymagana byłaby migracja
do obiektowego storage (S3-compatible) — **świadomie nie zaimplementowane
teraz**, bo obecna skala (jeden VPS) tego nie wymaga.

## Backup / restore

`scripts/backup-db.sh` — `pg_dump` przez `docker compose exec`, odczytuje
credentials wyłącznie z `.env.prod` (nigdy jako argument CLI), zapisuje
plik z timestampem do `backups/` (gitignored). `scripts/restore-db.sh` —
odwrotna operacja, wymaga pisemnego potwierdzenia (`yes`) przed
wykonaniem (operacja destrukcyjna). Zweryfikowane lokalnie: backup
wygenerował poprawny, kompletny plik `.sql` (potwierdzone nagłówkiem
PostgreSQL dump).

## Healthchecks

| Serwis | Mechanizm |
|---|---|
| `postgres` | `pg_isready -U ... -d ...` |
| `redis` | `redis-cli ping` |
| `api` | `node -e "fetch('http://localhost:3001/health')..."` (bez dodatkowych pakietów na Alpine) |
| `web` | analogiczny `fetch` na `/` |

`api` zależy od `postgres` z `condition: service_healthy` (prawdziwa,
krytyczna zależność) i od `redis` z `condition: service_started`
(niekrytyczna — patrz wyżej).

## Checklista: co zaktualizować po realnym deploymencie (luty 2027)

- [ ] Wpisać realny publiczny URL frontendu/API w dokumencie 01, §15 i w
      pracy (rozdział Wdrożenie).
- [ ] Zamienić status "PREPARED, not deployed" na "DEPLOYED" wszędzie,
      gdzie się pojawia w pracy (dokument 01, README diploma, ten
      dokument).
- [ ] Dodać screenshoty z realnego publicznego URL (jeśli promotor
      wymaga) — dokument 14.
- [ ] Potwierdzić certyfikat TLS wydany przez Let's Encrypt (nie
      wewnętrzny CA Caddy) — zrzut ekranu/informacja o certyfikacie w
      przeglądarce.
- [ ] Wykonać pełen zewnętrzny smoke test (lista w `docs/deployment.md`,
      sekcja "Post-deployment checklist").
- [ ] Zaktualizować dokument 17 (harmonogram) datą realnego deploymentu.
- [ ] Zaktualizować dokument 23 (open questions) — usunąć pytanie o
      "deployment URL po uruchomieniu w lutym", wpisać realny adres.
