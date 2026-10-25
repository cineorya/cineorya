# 04 — Plan researchu literaturowego i rynkowego

> ⚠ **UWAGA KRYTYCZNA**: ten dokument jest **planem researchu**, nie
> bibliografią. Nie zawiera żadnych wymyślonych autorów, książek, artykułów,
> dat publikacji ani cytowań. Każde źródło musi zostać samodzielnie
> znalezione i zweryfikowane przez zespół. Jeśli wcześniejszy dokument
> projektowy zawierał przykładową bibliografię — **nie traktować jej jako
> zweryfikowanej**, sprawdzić każdą pozycję od nowa.

## Część 1 — analiza rynku (dla rozdziału 1.1–1.2)

### Platformy do porównania

1. **IMDb** — baza danych filmów/seriali, oceny, recenzje.
2. **Letterboxd** — social-first, diary, listy, oceny.
3. **Trakt** — TV/movie tracking, scrobbling, statystyki.
4. **Rotten Tomatoes** — agregacja ocen krytyków i widzów.
5. *(opcjonalnie)* **TV Time** — tracking seriali, social.

### Kryteria porównania (proponowana macierz)

| Kryterium | IMDb | Letterboxd | Trakt | Rotten Tomatoes | TV Time | Cineorya |
|---|---|---|---|---|---|---|
| Catalog/database (źródło danych) | | | | | | TMDB (proxy) |
| Ocena — skala/kryteria | | | | | | 5 kryteriów (plot/acting/visuals/music/overall) |
| Recenzje tekstowe | | | | | | tak + spoiler flag |
| Watchlist | | | | | | tak (PLANNED/WATCHING/WATCHED) |
| TV tracking (sezon/odcinek) | | | | | | tak |
| Social (friends/activity) | | | | | | tak |
| System rekomendacji | | | | | | hybrydowy (content+collaborative+social), bez ML |
| People/cast pages | | | | | | tak |
| Moderacja/reports | | | | | | tak (reports + admin panel) |
| UX / responsywność | | | | | | responsywna (desktop/tablet/mobile — zweryfikowane w testach Playwright) |

**Instrukcja wypełnienia**: każda komórka wymaga faktycznego sprawdzenia
danej platformy (strona produktu, dokumentacja, publicznie dostępne
materiały) — nie wypełniać na podstawie ogólnej wiedzy/wrażenia.

### Jak formułować wnioski

Unikać:
- „na rynku nie istnieje żaden system, który...” — niemożliwe do
  udowodnienia bez wyczerpującego researchu.
- „Cineorya jest lepsza niż X” — subiektywne, bez miary.

Preferować:
- „analiza wybranych rozwiązań wykazała, że żadna z nich nie łączy
  wielokryterialnej oceny z jednoczesnym śledzeniem postępu seriali i
  rekomendacjami uwzględniającymi aktywność znajomych w jednym systemie”
  (**tylko jeśli to faktycznie potwierdzone researchem** — jeśli np.
  Trakt częściowo to robi, trzeba to uczciwie zaznaczyć).
- „w analizowanej grupie systemów…”.

## Część 2 — analiza technologiczna (dla rozdziału 1.3)

Dla każdej kategorii: alternatywy, kryteria wyboru, zalety, wady, **dlaczego
finalnie wybrano** daną technologię (uzasadnienie musi łączyć fakt
techniczny z kryterium, nie być samym stwierdzeniem faktu).

### Frontend

| Alternatywa | Do rozważenia |
|---|---|
| **Next.js** (wybrane, `16.4.2`) | App Router, React Server Components, wsparcie SSR/SSG, duży ekosystem |
| React SPA (Vite) | prostszy model mentalny, brak SSR out-of-the-box |
| Vue / Nuxt | inny ekosystem, mniejsza baza bibliotek w projekcie |

Kryteria do uzasadnienia wyboru: typowanie end-to-end z TypeScript,
ekosystem React, wsparcie dla App Router (routing plikowy), dostępność
`output: "standalone"` dla Docker (patrz dokument 15).

### Backend

| Alternatywa | Do rozważenia |
|---|---|
| **NestJS** (wybrane, `^10.4.0`) | architektura modularna, DI, dekoratory, integracja z Prisma/Swagger/class-validator |
| Express / Fastify | mniej struktury "z pudełka", więcej własnych decyzji architektonicznych |
| Java / Spring | inny ekosystem/JVM, większy narzut startowy projektu |

Kryteria: wsparcie dla modularnej architektury (istotne przy 16 modułach —
patrz dokument 01, §5), wbudowany DI, natywna integracja z
`class-validator`/`@nestjs/swagger`/`@nestjs/throttler`.

### Baza danych

| Alternatywa | Do rozważenia |
|---|---|
| **PostgreSQL** (wybrane) | relacyjny model, silne wsparcie dla unikalnych/złożonych indeksów (istotne dla `(tmdbId, mediaType)` — patrz dokument 07) |
| MySQL | podobny model relacyjny, inne niuanse (np. obsługa tablic natywnych — Postgres ma `Int[]` używane w `Movie.genreIds`/`User.favoriteGenreIds`) |
| MongoDB | model dokumentowy — mniej naturalny dla silnie relacyjnych danych (users/ratings/friendships z wieloma FK) |

### ORM

| Alternatywa | Do rozważenia |
|---|---|
| **Prisma** (wybrane, `6.19.3`) | generowany typowany klient, deklaratywny schema, migracje |
| TypeORM | alternatywny ORM w ekosystemie NestJS, inny model migracji |
| Query builder / raw SQL (Knex itp.) | więcej kontroli, więcej boilerplate |

### Cache

| Alternatywa | Do rozważenia |
|---|---|
| **Redis** (wybrane) | szybki cache in-memory, naturalny TTL, prosty model cache-aside |
| Brak cache / in-process cache | mniejsza złożoność infrastruktury, ale brak odciążenia TMDB przy wielu instancjach |

### Auth

| Alternatywa | Do rozważenia |
|---|---|
| **JWT (access + refresh)** (wybrane) | stateless access token, refresh z rotacją i server-side hash (patrz dokument 10) |
| Sesje server-side (cookie + store) | prostszy model unieważniania, ale wymaga współdzielonego session store między instancjami |

### Konteneryzacja

| Alternatywa | Do rozważenia |
|---|---|
| **Docker** (wybrane) | standard przemysłowy, multi-stage builds, przenośność |
| Bez konteneryzacji (bare-metal/VM) | prostsze dla jednego serwera, trudniejsza reprodukowalność środowiska |

### Testy

| Alternatywa | Do rozważenia |
|---|---|
| **Jest + Supertest** (backend) | standard w ekosystemie NestJS |
| **Playwright** (E2E browser) | multi-browser, auto-wait, trace viewer |
| Cypress (alternatywa do Playwright) | inny model architektury testów |

## Część 3 — teoria systemów rekomendacji (dla rozdziału 1.4)

Zespół powinien znaleźć i zacytować materiały definiujące:
- **content-based filtering**;
- **collaborative filtering** (user-based);
- **cold start problem**;
- **hybrid recommendation systems**.

To wprowadzenie teoretyczne jest potrzebne **przed** opisem własnego
algorytmu (dokument 09) — algorytm Cineorya jest praktyczną, uproszczoną,
w pełni deterministyczną implementacją koncepcji hybrydowej (bez uczenia
maszynowego), więc teoria powinna dać czytelnikowi kontekst do oceny tej
implementacji.

## Rodzaje źródeł do wyszukania

- Oficjalna dokumentacja technologii (Next.js, NestJS, Prisma, Redis,
  PostgreSQL, Docker, Caddy) — pierwsza linia źródeł dla rozdziału 1.3.
- Podręczniki/książki o inżynierii oprogramowania i architekturze
  aplikacji webowych.
- Artykuły naukowe o systemach rekomendacji (content-based, collaborative
  filtering, hybrid systems, cold start) — dla rozdziału 1.4.
- Dokumentacja techniczna/publikacje analizowanych platform (IMDb,
  Letterboxd, Trakt...) — dla rozdziału 1.1–1.2.
- *(jeśli wymagane przez promotora)* publikacje o bezpieczeństwie
  aplikacji webowych (OWASP i podobne) — dla rozdziału o bezpieczeństwie.

**Nie podawać żadnego cytowania, którego zespół nie zweryfikował
samodzielnie, czytając realne źródło.**
