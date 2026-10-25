# 03 — Cel i zakres pracy (propozycja — do akceptacji promotora)

> ⚠ Tytuł, cel i zakres poniżej są **propozycją zespołu na podstawie
> finalnego kodu**, nie zatwierdzoną treścią. Wymagają akceptacji promotora.

## Propozycja tytułu

**PL**: *Cineorya — platforma webowa do wielokryterialnej oceny, śledzenia i
rekomendacji filmów oraz seriali z funkcjami społecznymi*

**EN**: *Cineorya — a web platform for multi-criteria rating, tracking and
recommendation of movies and TV shows with social features*

*(do akceptacji promotora — alternatywne sformułowania możliwe, np. z
podkreśleniem "hybrid recommendation system" jeśli promotor uzna to za
właściwszy nacisk)*

## Cel pracy

Celem pracy jest zaprojektowanie i implementacja pełnostosowej (full-stack)
aplikacji webowej Cineorya, umożliwiającej:

1. katalogowanie filmów i seriali na podstawie danych zewnętrznego API
   (TMDB), bez konieczności utrzymywania własnej pełnej bazy tytułów;
2. wielokryterialną ocenę tytułów (5 niezależnych kryteriów: fabuła,
   aktorstwo, wizualia, muzyka, ogólna ocena) wraz z recenzjami tekstowymi
   i opcjonalną flagą spoilera;
3. śledzenie postępu oglądania (watchlist z trzema statusami oraz
   śledzeniem sezonu/odcinka dla seriali);
4. budowanie grafu społecznego (zaproszenia do przyjaźni, activity feed,
   blokowanie użytkowników) jako dodatkowego źródła sygnału rekomendacji;
5. generowanie rekomendacji na podstawie **hybrydowego, deterministycznego**
   algorytmu łączącego trzy niezależne sygnały: treściowy (ulubione gatunki
   użytkownika), kolaboratywny (podobieństwo ocen do innych użytkowników) i
   społeczny (aktywność znajomych), z fallbackiem na dane popularności przy
   braku wystarczającej historii użytkownika (cold start);
6. zapewnienie bezpiecznej autentykacji i autoryzacji (JWT z rotacją
   refresh-tokenów, role użytkownik/administrator) oraz panelu
   administracyjnego do moderacji treści;
7. przygotowanie aplikacji do wdrożenia produkcyjnego w architekturze
   kontenerowej (Docker, reverse proxy z automatycznym TLS).

### Kryteria uznania projektu za zrealizowany

- Wszystkie moduły wymienione w dokumencie 01 są zaimplementowane i objęte
  testami (jednostkowymi, integracyjnymi E2E i end-to-end w przeglądarce).
- Algorytm rekomendacji faktycznie wykorzystuje trzy zadeklarowane sygnały
  (nie jest samym rankingiem popularności) — zweryfikowane w dokumencie 09.
- Produkcyjna konfiguracja Docker/Caddy jest zweryfikowana lokalnie
  (migracje na czystej bazie, healthchecki, izolacja sieciowa, restart
  bez utraty danych) — zweryfikowane w dokumencie 15.
- *(opcjonalnie, jeśli zespół zdąży przed obroną)* realny deployment na
  publicznym VPS z działającym TLS.

## Zakres pracy

### W zakresie
- Projekt i implementacja backendu REST API (NestJS + PostgreSQL + Prisma).
- Projekt i implementacja frontendu (Next.js + React + TypeScript).
- Integracja z zewnętrznym API katalogowym (TMDB).
- Mechanizmy bezpieczeństwa: autentykacja JWT, autoryzacja oparta na rolach,
  rate limiting, walidacja danych wejściowych.
- Warstwa cache (Redis) z obsługą trybu awaryjnego (graceful degradation).
- Algorytm rekomendacji hybrydowych.
- Testy jednostkowe, integracyjne (E2E API) i end-to-end w przeglądarce
  (Playwright).
- Konteneryzacja aplikacji (Docker) i konfiguracja produkcyjna (Docker
  Compose + Caddy jako reverse proxy z automatycznym TLS).
- Dokumentacja techniczna projektu (ten pakiet + dokumentacja w repozytorium).

### Poza zakresem
- Uczenie maszynowe / modele predykcyjne (algorytm rekomendacji jest
  deterministyczny, oparty na regułach i wagach — patrz dokument 09).
- Aplikacje mobilne natywne (iOS/Android) — tylko responsywna aplikacja
  webowa.
- Płatności / monetyzacja.
- Obiektowe przechowywanie plików (S3 itp.) — avatary przechowywane lokalnie
  w wolumenie Docker (uzasadnienie w dokumencie 15).
- Zero-downtime deployment / orkiestracja kontenerów (Kubernetes) —
  świadomie uznane za niewspółmierne do skali projektu dyplomowego.
- Rzeczywisty publiczny deployment na VPS **nie jest gwarantowanym elementem
  zakresu tej pracy** — jest planowany (luty 2027), ale jeśli nie zostanie
  wykonany przed oddaniem pracy, praca opisuje konfigurację jako
  przygotowaną i zweryfikowaną lokalnie, nie jako wdrożoną publicznie.

## Odbiorca (dla kogo jest system)

Użytkownik indywidualny zainteresowany katalogowaniem i oceną filmów/seriali
oraz odkrywaniem nowych tytułów na podstawie własnych preferencji i
aktywności znajomych — odpowiednik grupy docelowej platform typu
Letterboxd/Trakt (patrz dokument 04 dla analizy porównawczej).
