# Wdrożenie produkcyjne — Cineorya (VPS + Docker + Caddy)

Docelowa infrastruktura: zwykły serwer VPS z Ubuntu LTS (np. Hetzner CX33: 4 vCPU /
8 GB RAM / ~80 GB SSD — nic w tym dokumencie nie zależy jednak od API konkretnego
dostawcy), cała aplikacja w kontenerach Docker, Caddy jako jedyny punkt wejścia
(TLS + reverse proxy). PostgreSQL i Redis również działają w Dockerze i nie są
publikowane na zewnątrz.

Żaden krok nie wymaga instalowania Node.js ani pnpm na serwerze — wszystko poza
samym Docker Engine jest budowane i uruchamiane wewnątrz kontenerów.

> Ten dokument dotyczy **prawdziwego serwera z domeną**. Do uruchomienia aplikacji
> na jednym komputerze służy `docker-compose.local.yml` — zob.
> [INSTRUKCJA_URUCHOMIENIA.md](../INSTRUKCJA_URUCHOMIENIA.md).

---

## 0. Co jest potrzebne przed rozpoczęciem

Konfiguracja jest gotowa do wdrożenia, ale samo wdrożenie wymaga:

- konta u dostawcy (np. Hetzner) i utworzonego serwera VPS z publicznym adresem IPv4
  (opcjonalnie IPv6);
- nazwy domeny i dostępu do jej ustawień DNS;
- dostępu SSH do serwera.

Gdy te trzy elementy są gotowe, wykonaj kolejno sekcje 1–10. Kroki wykonywane
ręcznie u dostawcy lub na serwerze oznaczono **[RĘCZNIE]**.

---

## 1. Utworzenie serwera

Zalecana konfiguracja (przykład — Hetzner Cloud):

- **Obraz:** Ubuntu 24.04 LTS (lub dowolny aktualny Ubuntu LTS)
- **Typ:** CX33 (4 vCPU / 8 GB RAM) lub odpowiednik
- **Dysk:** ~80 GB SSD/NVMe
- **Firewall:** reguły opisano w sekcji 4 — nie wymagają niczego specyficznego dla
  danego dostawcy.

**[RĘCZNIE]** Utwórz serwer, zapisz jego publiczny adres IP (v4/v6) i upewnij się,
że masz dostęp SSH (klucz, nie hasło — zob. sekcję 5).

---

## 2. DNS

Dla domeny (przykład: `cineorya.app`) potrzebne są rekordy:

| Typ | Nazwa | Wartość |
|------|-------|-----------------|
| A    | `@`   | `<VPS_IPv4>`    |
| A    | `api` | `<VPS_IPv4>`    |
| AAAA | `@`   | `<VPS_IPv6>` *(tylko jeśli serwer ma działający IPv6)* |
| AAAA | `api` | `<VPS_IPv6>` *(analogicznie)* |

Jeśli potrzebna jest subdomena `www`: dodaj `A www → <VPS_IPv4>` oraz przekierowanie
u dostawcy DNS albo osobny blok w Caddy (nie ma go w obecnym, minimalnym `Caddyfile`).

**[RĘCZNIE]** Utwórz rekordy u dostawcy DNS, a następnie sprawdź rozwiązywanie nazw
(z dowolnego komputera):

```bash
dig +short cineorya.app
dig +short api.cineorya.app
```

Obie komendy powinny zwrócić adres IP serwera. Jeśli tak nie jest — poczekaj na
propagację DNS (od kilku minut do kilku godzin) i spróbuj ponownie. **Nie uruchamiaj
Caddy, dopóki DNS nie działa** — w przeciwnym razie Let's Encrypt nie przejdzie
weryfikacji HTTP-01 i zastosuje czasową blokadę kolejnych prób.

---

## 3. Wstępna konfiguracja serwera

**[RĘCZNIE / przez SSH]**

```bash
# 1. Aktualizacja pakietów
sudo apt update && sudo apt upgrade -y

# 2. Użytkownik do wdrożeń (nie root do codziennej pracy)
sudo adduser deploy
sudo usermod -aG sudo deploy
# skopiuj swój publiczny klucz SSH do ~deploy/.ssh/authorized_keys,
# następnie zaloguj się jako deploy i kontynuuj z tego konta

# 3. Instalacja Docker Engine (oficjalny sposób)
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker deploy
# zaloguj się ponownie, aby uprawnienia grupy docker zaczęły działać

# 4. Wtyczka Docker Compose jest instalowana razem z Dockerem — sprawdzenie:
docker compose version
```

Node.js/pnpm **nie są** instalowane na serwerze — wszystko budują wieloetapowe
obrazy Docker (`apps/api/Dockerfile`, `apps/web/Dockerfile`).

---

## 4. Firewall

### UFW (na serwerze)

```bash
sudo ufw allow 22/tcp     # SSH
sudo ufw allow 80/tcp     # HTTP (przekierowanie na HTTPS)
sudo ufw allow 443/tcp    # HTTPS
sudo ufw enable
sudo ufw status verbose
```

Jeśli SSH działa na innym porcie niż 22 (zmieniony samodzielnie) — zastąp `22/tcp`
właściwym portem.

**Nie otwieraj** portów `3000`, `3001`, `5432`, `6379` — w `docker-compose.prod.yml`
nie są one publikowane na hosta, więc nie ma takiej potrzeby.

### Firewall dostawcy (alternatywa lub uzupełnienie UFW)

Przykład dla Hetzner: Firewalls → Create Firewall →

- Ruch przychodzący: `22/tcp` (Twój adres IP lub dowolny), `80/tcp` dowolny,
  `443/tcp` dowolny
- Pozostały ruch — domyślnie blokowany.

**[RĘCZNIE]** — w panelu dostawcy.

---

## 5. Podstawy bezpieczeństwa SSH

- Używaj kluczy SSH zamiast haseł.
- Logowanie hasłem można wyłączyć (`PasswordAuthentication no` w
  `/etc/ssh/sshd_config`) **dopiero po potwierdzeniu, że logowanie kluczem działa** —
  w przeciwnym razie można utracić dostęp do serwera.
- Logowanie na konto `root` można zablokować (`PermitRootLogin no`), ale najpierw
  upewnij się, że użytkownik `deploy` (sekcja 3) działa i ma uprawnienia `sudo`.
- Nie wprowadzaj obu zmian jednocześnie bez sprawdzenia pomiędzy nimi.

---

## 6. Pobranie repozytorium i plik `.env.prod`

**[RĘCZNIE / przez SSH, jako `deploy`]**

```bash
git clone <URL_REPOZYTORIUM> cineorya
cd cineorya

cp .env.prod.example .env.prod
nano .env.prod   # uzupełnij prawdziwymi wartościami — zob. sekcję 7
chmod 600 .env.prod
```

**Nigdy nie commituj `.env.prod`** — plik jest już w `.gitignore`.

---

## 7. Uzupełnienie `.env.prod`

Pełna lista zmiennych z opisami znajduje się w `.env.prod.example`. W skrócie:

| Zmienna | Wartość produkcyjna |
|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | nowe losowe hasło — **nie** hasło deweloperskie |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | wygeneruj nowe — zob. sekcję 8 |
| `TMDB_API_TOKEN` | Twój token TMDB (v4 „API Read Access Token”) |
| `WEB_DOMAIN` / `API_DOMAIN` | same domeny dla Caddy, np. `cineorya.app` / `api.cineorya.app` |
| `ACME_EMAIL` | e-mail do powiadomień Let's Encrypt |
| `WEB_APP_URL` | **z https://**, np. `https://cineorya.app` — musi dokładnie odpowiadać adresowi frontendu (używany w CORS) |
| `NEXT_PUBLIC_API_URL` | **z https://**, np. `https://api.cineorya.app` — wbudowywany w bundle przeglądarki podczas budowania |
| `SWAGGER_ENABLED` | `false` |

Zmienne faktycznie używane w kodzie: `DATABASE_URL`, `PORT`, `NODE_ENV`,
`SWAGGER_ENABLED`, `WEB_APP_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
`JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `TMDB_API_TOKEN`,
`TMDB_API_BASE_URL`, `REDIS_URL` (backend); `NEXT_PUBLIC_API_URL` (frontend — jedyna
zmienna `NEXT_PUBLIC_*` w projekcie). Zmiennych e-mail/SMTP nie ma — `MailService`
zapisuje link resetu hasła w logach (zob. README).

---

## 8. Generowanie sekretów

**Nigdy nie używaj sekretów deweloperskich w produkcji.**

```bash
# Sekrety JWT — wykonaj dwukrotnie, osobno dla ACCESS i REFRESH:
openssl rand -base64 48
```

Wklej wynik bezpośrednio do `.env.prod` (`JWT_ACCESS_SECRET=...`,
`JWT_REFRESH_SECRET=...`) — **nie zapisuj go nigdzie indziej**.

```bash
# Hasło PostgreSQL — osobna losowa wartość:
openssl rand -hex 24
```

---

## 9. Budowanie i pierwsze uruchomienie

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

Uruchamiane są kolejno: `postgres` → `redis` → `api` (wykonuje
`prisma migrate deploy`, a następnie startuje zbudowany `dist/main.js`) → `web` →
`caddy` (automatycznie uzyskuje certyfikat TLS Let's Encrypt dla
`WEB_DOMAIN`/`API_DOMAIN` — dlatego DNS z sekcji 2 musi działać *przed* tym krokiem).

Sprawdzenie:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
docker compose -f docker-compose.prod.yml --env-file .env.prod logs api | head -30
```

W logach `api` powinno pojawić się: `migrations found`, a następnie
`No pending migrations to apply` (kolejne wdrożenie) lub lista
`Applying migration ...` (pierwsze wdrożenie na pustej bazie), oraz linia
`[Bootstrap] Cineorya API listening on port 3001`.

Sprawdzenie stron:

```bash
curl -I https://<WEB_DOMAIN>
curl https://<API_DOMAIN>/health
```

### Lokalny test bez prawdziwej domeny

Aby przetestować lokalnie właśnie ten plik (z Caddy), bez prawdziwego DNS/domeny,
ustaw w `.env.prod` `WEB_DOMAIN=localhost` oraz `API_DOMAIN=api.localhost`. Caddy
rozpozna niepubliczną nazwę i wystawi certyfikat z własnego **wewnętrznego** CA
zamiast Let's Encrypt (przeglądarka ostrzeże o niezaufanym certyfikacie — to
oczekiwane; w terminalu użyj `curl -k`). Dla prawdziwej domeny nic nie trzeba
zmieniać — Let's Encrypt włącza się automatycznie.

> Do zwykłego uruchomienia na jednym komputerze wygodniejszy jest
> `docker-compose.local.yml` (bez Caddy i certyfikatów).

---

## 10. Utworzenie pierwszego administratora

W projekcie celowo nie ma skryptu tworzącego konto administratora (ze względów
bezpieczeństwa — zob. README). Procedura:

1. Zarejestruj zwykłe konto przez `https://<WEB_DOMAIN>/register`.
2. Nadaj mu rolę administratora bezpośrednio w bazie (wartości użytkownika i bazy
   z `.env.prod`):

   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod exec postgres \
     sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE users SET role='"'"'ADMIN'"'"' WHERE email='"'"'admin@example.com'"'"';"'
   ```

3. Odśwież stronę — backend przy każdym żądaniu do `/admin/*` odczytuje aktualną
   rolę z bazy, a frontend po odświeżeniu pokaże zakładkę **Admin**.

Nie umieszczaj adresu e-mail ani hasła administratora w repozytorium ani w tym
dokumencie.

---

## 11. Wdrażanie aktualizacji

```bash
cd cineorya
./scripts/backup-db.sh                                     # zob. sekcję 12 — kopia przed każdym wydaniem
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod build
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
docker compose -f docker-compose.prod.yml --env-file .env.prod ps     # wszystkie usługi healthy?
docker compose -f docker-compose.prod.yml --env-file .env.prod logs api --tail 30   # migracje zastosowane?
```

Nie jest to wdrożenie bez przestojów (`api`/`web` restartują się na kilka sekund) —
dla projektu dyplomowego jest to świadomie akceptowalne; Kubernetes ani blue-green
nie są tu potrzebne. Kolejność: kopia zapasowa → pull → build → (migracje,
automatycznie przy starcie `api`) → restart → sprawdzenie stanu — zawsze
z kopią zapasową na początku.

Wolumeny (`cineorya_postgres_prod_data`, `cineorya_api_uploads`, `caddy_data`,
`caddy_config`) nie są naruszane przez `up -d`/`build` — przetrwają każde zwykłe
wdrożenie.

---

## 12. Kopia zapasowa i przywracanie bazy

```bash
./scripts/backup-db.sh
# -> backups/cineorya_YYYYMMDD_HHMMSS.sql (w .gitignore)
```

Przywracanie (operacja niszcząca — nadpisuje pasujące wiersze, wymaga
potwierdzenia):

```bash
./scripts/restore-db.sh backups/cineorya_20261025_120000.sql
```

Wykonuj `backup-db.sh` przed każdym wdrożeniem zawierającym nową migrację Prisma.

---

## 13. Przyszłe CI/CD (obecnie nieskonfigurowane)

Automatyczne wdrażanie przez GitHub Actions nie zostało dodane — wymagałoby
umieszczenia danych dostępowych SSH w GitHub Secrets, co powinno być świadomą
decyzją, a nie domyślną konfiguracją.

Minimalny workflow wyglądałby tak (szkic, niedodany do repozytorium):

```yaml
on:
  push:
    branches: [main]
jobs:
  deploy:
    steps:
      - uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.VPS_HOST }}
          username: deploy
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            cd cineorya
            ./scripts/backup-db.sh
            git pull
            docker compose -f docker-compose.prod.yml --env-file .env.prod up --build -d
```

Do tego czasu ręczne wdrożenie według sekcji 11 jest w pełni wystarczające.

---

## 14. Lista kontrolna po wdrożeniu

Po pierwszym prawdziwym wdrożeniu sprawdź:

- [ ] `https://<WEB_DOMAIN>` i `https://<API_DOMAIN>/health` mają zaufany
      (nie samopodpisany) certyfikat.
- [ ] `http://<WEB_DOMAIN>` przekierowuje na `https://`.
- [ ] Gość: strona główna, filmy, seriale, wyszukiwanie, strony osób.
- [ ] Uwierzytelnianie: rejestracja → logowanie → ciasteczko refresh ustawione →
      odświeżenie strony → sesja przywrócona → wylogowanie → refresh już nie działa.
- [ ] Użytkownik: ocena, recenzja, ulubione, watchlista, profil, ustawienia.
- [ ] Funkcje społeczne: znajomi, aktywność, powiadomienia, zgłoszenia.
- [ ] Rekomendacje.
- [ ] Admin: dashboard, użytkownicy, recenzje, tytuły, zgłoszenia (na koncie
      z sekcji 10).
- [ ] `GET /docs` i `GET /docs-json` → 404.
- [ ] Porty `5432`/`6379`/`3000`/`3001` niedostępne z zewnątrz
      (`curl` z innego komputera na `<IP>:5432` itd. nie łączy się).
- [ ] `docker compose ... logs` nie zawiera sekretów, stack trace'ów ani
      powtarzających się restartów.
- [ ] `docker stats` — zużycie RAM przez usługi w rozsądnych granicach
      (dla CX33 z 8 GB z dużym zapasem).
- [ ] Test restartu: `docker compose ... restart` — baza, awatary i sesje
      przetrwają restart; Redis łączy się ponownie.

---

## 15. Znane ograniczenia obecnej architektury

- **Awatary** są przechowywane w wolumenie Docker (`cineorya_api_uploads`) na jednym
  serwerze — świadomie akceptowalne przy wdrożeniu na jeden serwer. Przy skalowaniu
  poziomym (wiele instancji `api`) potrzebny byłby magazyn obiektowy (zgodny z S3) —
  celowo go nie dodano, bo obecna skala (jeden VPS) tego nie wymaga.
- **Wdrożenie bez przestojów** nie jest zaimplementowane — krótki restart `api`/`web`
  podczas wdrożenia jest oczekiwany i akceptowalny dla obecnej skali projektu.
- **CI/CD** nie jest skonfigurowane — wdrożenie wykonuje się ręcznie według sekcji 11.
