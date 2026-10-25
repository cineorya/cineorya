# 17 — Harmonogram (as-built, na podstawie realnej historii Git)

> ⚠ Poniższe daty pochodzą **wyłącznie** z `git log` tego repozytorium
> (zweryfikowane 2026-10-25). Nie reprezentują one z pewnością
> rzeczywistego czasu pracy koncepcyjnej/projektowej, która mogła
> odbywać się przed pierwszym commitem (np. research, wireframes, decyzje
> architektoniczne spisane poza repozytorium) — to musi potwierdzić zespół
> (patrz dokument 23).

## Surowe dane

- Pierwszy commit: **2026-10-04** (`Initial commit`).
- Ostatni commit (na dzień przygotowania tego pakietu): **2026-10-25**
  (`chore: add production deployment configuration`).
- Łącznie: **25 commitów** na branchu `main`.
- Rozkład commitów w czasie:

| Data | Liczba commitów | Charakter (na podstawie treści commitów) |
|---|---|---|
| 2026-10-04 | 1 | Inicjalizacja monorepo |
| 2026-10-08 | 13 | Główny blok implementacji: Postgres/Prisma, auth, katalog TMDB, ratings, frontend auth, watchlist, profile/favorites, friends/activity, notifications, admin, Redis cache, recommendations, security (rate limiting, Helmet, reset hasła) |
| 2026-10-23 | 5 | Account settings/moderation (blocks, reports, spoiler flag), UI polish, Next.js upgrade, person pages |
| 2026-10-24 | 5 | Swagger/OpenAPI, Playwright QA, pre-prod QA/polish, production Docker setup, production resilience fixes |
| 2026-10-25 | 1 | Production deployment configuration (Caddy, docs/deployment.md) |

## Obserwacja wymagająca uwagi zespołu

Historia Git pochodzi z **jednej tożsamości commitującej** (konto
GitHub `cineorya`, dwa powiązane adresy e-mail) — nie z rozdzielonych
kont per członek zespołu. To oznacza, że **Git sam w sobie nie jest
dowodem indywidualnego wkładu poszczególnych osób** w ten projekt.
Możliwe wyjaśnienia (do potwierdzenia przez zespół, nie zgadywać):
- praca była wykonywana przy współdzielonym koncie/pair programming;
- commity były robione przez jedną osobę w imieniu zespołu po code
  review innych członków;
- inne — zespół musi to wyjaśnić samodzielnie w rozdziale "Organizacja
  pracy w zespole" (patrz dokument 02, §3).

## Propozycja harmonogramu "as-built" (do uzupełnienia)

| Faza | Zakres (na podstawie treści commitów) | Data (git) | Czas trwania |
|---|---|---|---|
| Inicjalizacja | Struktura monorepo, konfiguracja narzędzi | 2026-10-04 | TODO (zespół: ile dni realnie od researchu do tego commitu?) |
| Backend foundation | PostgreSQL + Prisma + auth | 2026-10-08 (wczesne commity tego dnia) | TODO |
| Core features | Katalog, ratings, watchlist, profile, friends/activity, notifications, admin, recommendations, Redis, security | 2026-10-08 (większość commitów) | TODO |
| Rozszerzenie zakresu | Settings/moderation, blocks/reports/spoiler, UI polish, person pages | 2026-10-23 | TODO |
| Dokumentacja API + QA | Swagger, Playwright, pre-prod QA | 2026-10-24 | TODO |
| Production readiness | Docker, resilience fixes, deployment config | 2026-10-24 — 2026-10-25 | TODO |
| *(planowane)* Realny deployment | VPS, domena, DNS, TLS | **luty 2027** (zadeklarowane przez zespół, nie z repozytorium) | TODO |
| *(planowane)* Finalizacja pracy pisemnej | Redakcja, formatowanie, obrona | TODO | TODO |

## Dane do zbudowania wykresu Gantta

Zespół może zbudować wykres Gantta na bazie powyższej tabeli, **wypełniając
kolumny TODO rzeczywistymi danymi** (np. datami rozpoczęcia pracy
koncepcyjnej, która mogła wyprzedzać pierwszy commit). Bez tych danych
Gantt oparty wyłącznie na datach commitów będzie nierealistycznie
"skompresowany" (3 tygodnie kalendarzowe) i może nie odzwierciedlać
rzeczywistego nakładu pracy (research, decyzje projektowe, debugging
niewidoczny w samych commitach).

⚠ **Nie fałszować dat.** Jeśli zespół nie jest w stanie precyzyjnie
odtworzyć wcześniejszego harmonogramu, lepiej jawnie napisać w pracy "prace
koncepcyjne prowadzono od [miesiąc], implementacja — [zakres dat z Git]"
niż wymyślać szczegółowy, fałszywie precyzyjny harmonogram.
