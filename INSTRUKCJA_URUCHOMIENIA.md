# Cineorya — instrukcja uruchomienia

Cineorya to aplikacja webowa do katalogowania, oceniania i śledzenia filmów
oraz seriali (frontend Next.js, backend NestJS, baza PostgreSQL, cache Redis,
dane o filmach z TMDB API).

Poniżej opisano dwa sposoby uruchomienia:

- **Sposób A — Docker (zalecany):** jedna komenda, wymagany tylko Docker.
- **Sposób B — tryb deweloperski:** dla osób, które chcą przeglądać lub
  zmieniać kod (Node.js + pnpm).

---

## 1. Wymagania

| | Sposób A (Docker) | Sposób B (deweloperski) |
|---|---|---|
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS / Linux) | ✔ | ✔ (baza danych) |
| Node.js 20 lub nowszy (zalecany 24 LTS) | — | ✔ |
| pnpm (instalowany komendą `corepack enable`) | — | ✔ |
| Połączenie z internetem (dane filmów z TMDB) | ✔ | ✔ |
| Wolne porty **3000** i **3001** | ✔ | ✔ |

## 2. Token TMDB (wymagany w obu sposobach)

Dane o filmach pobierane są z bezpłatnego API serwisu TMDB. Aplikacja
potrzebuje tokenu dostępu:

1. Załóż bezpłatne konto na <https://www.themoviedb.org/signup>.
2. Wejdź w **Settings → API** (<https://www.themoviedb.org/settings/api>)
   i złóż wniosek o klucz (typ „Developer”, dane można podać ogólne).
3. Skopiuj wartość **API Read Access Token** (długi ciąg zaczynający się od
   `eyJ…`). *Nie* „API Key” — potrzebny jest właśnie Read Access Token.

> Jeśli autorzy przekazali token osobno (np. e-mailem), można użyć go
> bezpośrednio i pominąć ten punkt.

---

## 3. Sposób A — uruchomienie w Dockerze (zalecany)

1. **Uruchom Docker Desktop** i poczekaj, aż będzie gotowy (zielona ikona).

2. **Rozpakuj archiwum** i otwórz terminal w folderze projektu
   (tam, gdzie leży plik `docker-compose.local.yml`).

3. **Utwórz plik konfiguracyjny** z szablonu:

   macOS / Linux:
   ```bash
   cp .env.docker.example .env.docker
   ```
   Windows (PowerShell):
   ```powershell
   Copy-Item .env.docker.example .env.docker
   ```

4. **Wklej token TMDB** do pliku `.env.docker` (dowolny edytor tekstu):
   ```
   TMDB_API_TOKEN=eyJ...twój_token...
   ```

5. **Uruchom aplikację:**
   ```bash
   docker compose -f docker-compose.local.yml up --build
   ```
   Pierwsze uruchomienie trwa **ok. 5–10 minut** (pobieranie obrazów i
   budowanie aplikacji). Kolejne uruchomienia trwają kilka sekund.
   Aplikacja jest gotowa, gdy w logach pojawi się
   `Cineorya API listening on port 3001`.

6. **Otwórz w przeglądarce:**

   | Adres | Co to jest |
   |---|---|
   | <http://localhost:3000> | aplikacja (frontend) |
   | <http://localhost:3001/docs> | dokumentacja API (Swagger) |
   | <http://localhost:3001/health> | stan systemu (`database: up`, `redis: up`) |

**Zatrzymanie:** `Ctrl + C` w terminalu, a następnie:
```bash
docker compose -f docker-compose.local.yml down
```
Dane (konta, oceny) zostają zachowane do następnego uruchomienia.
Aby usunąć także dane: `docker compose -f docker-compose.local.yml down -v`.

---

## 4. Pierwsze kroki w aplikacji

Baza danych startuje pusta — katalog filmów jest dostępny od razu (z TMDB),
a konta trzeba założyć.

1. **Rejestracja:** <http://localhost:3000/register> — nazwa użytkownika,
   e-mail, hasło (min. 8 znaków). Do zaprezentowania funkcji społecznych
   (znajomi, feed aktywności, powiadomienia) warto założyć **dwa konta** —
   drugie w oknie incognito.

2. **Konto administratora** (opcjonalnie). Rolę nadaje się celowo poza
   aplikacją (z poziomu bazy), nie przez interfejs:
   ```bash
   docker compose -f docker-compose.local.yml exec postgres psql -U cineorya -d cineorya -c "UPDATE users SET role='ADMIN' WHERE email='twoj@email.pl';"
   ```
   Następnie odśwież stronę — w menu pojawi się zakładka **Admin**.

3. **Reset hasła.** Projekt nie korzysta z prawdziwego serwera e-mail
   (poza zakresem pracy) — link do resetu trafia do logów backendu:
   ```bash
   docker compose -f docker-compose.local.yml logs api
   ```
   Szukaj linii `[DEV EMAIL] … Reset link: http://localhost:3000/reset-password?token=…`
   (link jest ważny 30 minut).

> **Limit logowań:** w ramach zabezpieczenia przed zgadywaniem haseł
> dozwolonych jest 5 prób logowania na minutę z jednego adresu. Po
> przekroczeniu aplikacja prosi o odczekanie minuty.

---

## 5. Sposób B — tryb deweloperski

Dla osób, które chcą uruchomić projekt z kodu źródłowego z automatycznym
przeładowaniem po zmianach.

```bash
corepack enable                      # aktywuje pnpm
pnpm install                         # instalacja zależności

cp .env.example .env                 # konfiguracja bazy (Docker)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

W pliku `apps/api/.env` uzupełnij `TMDB_API_TOKEN=` (punkt 2).

```bash
pnpm db:up          # PostgreSQL + Redis w Dockerze
pnpm db:migrate     # utworzenie tabel
```

Następnie w **dwóch osobnych terminalach**:
```bash
pnpm dev:api        # backend  — http://localhost:3001
pnpm dev:web        # frontend — http://localhost:3000
```

Administrator w trybie deweloperskim: `pnpm admin:promote twoj@email.pl`.

### Testy
```bash
pnpm test                                  # testy jednostkowe backendu (Jest)
pnpm test:e2e                              # testy integracyjne API (wymagają bazy: pnpm db:up)
pnpm --filter web exec playwright install chromium   # jednorazowo
pnpm --filter web exec playwright test     # testy przeglądarkowe (aplikacja musi działać)
```
Testy przeglądarkowe korzystają z kont testowych opisanych w
`apps/web/e2e-browser/helpers.ts` — należy je wcześniej zarejestrować
w uruchomionej aplikacji, a kontu `qa.admin@example.com` nadać rolę
administratora (`pnpm admin:promote qa.admin@example.com`).

---

## 6. Rozwiązywanie problemów

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| Katalog filmów pusty / błąd ładowania filmów | Brak pliku `.env.docker` lub tokenu w nim (punkt 3.3–3.4), albo nieprawidłowy token TMDB (np. „API Key” zamiast „API Read Access Token”). Sprawdź `docker compose -f docker-compose.local.yml logs api`. |
| `port is already allocated` / `address already in use` | Port 3000 lub 3001 jest zajęty przez inny program — zamknij go i uruchom ponownie. |
| `Cannot connect to the Docker daemon` | Docker Desktop nie jest uruchomiony. |
| Strona otwiera się, ale nie można się zalogować | Odczekaj minutę (limit logowań) i spróbuj ponownie; sprawdź, czy otwierasz `http://localhost:3000` (nie adres IP). |
| Zmiany w kodzie nie są widoczne w Sposobie A | Obrazy budują się z kodu w momencie uruchomienia — uruchom ponownie z `--build`. |

---

## 7. Struktura projektu (skrót)

```
cineorya/
├── apps/web/                 # frontend — Next.js, React, Tailwind CSS
├── apps/api/                 # backend — NestJS, Prisma (schemat bazy: apps/api/prisma/)
├── docs/diploma/             # dokumentacja techniczna do pracy dyplomowej
├── docker-compose.local.yml  # Sposób A: cała aplikacja w Dockerze
├── docker-compose.yml        # Sposób B: tylko PostgreSQL + Redis
├── docker-compose.prod.yml   # wdrożenie produkcyjne na serwer (docs/deployment.md)
└── INSTRUKCJA_URUCHOMIENIA.md
```
