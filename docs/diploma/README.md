# Cineorya — pakiet materiałów do pracy inżynierskiej (docs/diploma/)

> **Nowe (uwagi promotora z 24.11):** [`25_REALIZACJA_LOGOWANIE_OCENY_WIDOCZNOSC.md`](25_REALIZACJA_LOGOWANIE_OCENY_WIDOCZNOSC.md)
> — logowanie, uwierzytelnianie, oceny i macierz „kto, kiedy, co widzi"
> (zrzuty ekranu w `screenshots/`).

> **Nie kopiować automatycznie treści z tych plików do pracy dyplomowej.**
> Materiały w tym katalogu stanowią techniczne źródło informacji i plan
> opracowania dokumentacji — nie są gotowym tekstem pracy. Autorzy części
> pisemnej muszą samodzielnie sformułować treść, zweryfikować źródła naukowe
> i podjąć decyzje, których nie można wyczytać z samego kodu.

## Dlaczego ten pakiet istnieje

Cineorya jest w pełni zaimplementowana i przetestowana (patrz
[`11_TESTING_AND_RESULTS.md`](11_TESTING_AND_RESULTS.md) dla aktualnych
liczb). Ten katalog to **handoff dokumentacyjny** dla osób, które będą pisać
część pisemną pracy inżynierskiej w Collegium Da Vinci (kierunek Informatyka)
— ma umożliwić im zrozumienie architektury, poprawne opisanie projektu,
zbudowanie diagramów UML/ERD, przygotowanie tabel wymagań i materiałów do
obrony, **bez zgadywania lub wymyślania funkcji, których nie ma w kodzie**.

## Zasada źródła prawdy

Wszystko w tym pakiecie zostało zweryfikowane względem aktualnego stanu
repozytorium Cineorya (kod, `prisma/schema.prisma`, migracje, testy,
Dockerfiles, `docker-compose*.yml`, `Caddyfile`, historia Git) — **nie**
wyłącznie na podstawie README czy wcześniejszych dokumentów projektowych.
Tam, gdzie wcześniejsze założenia różnią się od finalnej implementacji,
różnica jest jawnie oznaczona (patrz
[`30. Różnice`](01_PROJECT_SOURCE_OF_TRUTH.md#7-funkcje-planowane-wcześniej-ale-niezaimplementowane)
w dokumencie 01 oraz pełna lista w sekcji poniżej "Różnice: plan vs.
implementacja").

## Mapa plików

| Plik | Co zawiera | Kto z tego korzysta |
|---|---|---|
| [`01_PROJECT_SOURCE_OF_TRUTH.md`](01_PROJECT_SOURCE_OF_TRUTH.md) | Najważniejszy dokument — pełny, zweryfikowany opis projektu: cel, aktorzy, moduły, stack, architektura, status każdej funkcjonalności z odsyłaczami do kodu | Wszyscy autorzy, jako punkt startowy |
| [`02_THESIS_STRUCTURE.md`](02_THESIS_STRUCTURE.md) | Proponowany spis treści pracy wg wymagań CDV, z instrukcją co wpisać w każdy podrozdział | Osoba koordynująca redakcję |
| [`03_GOAL_AND_SCOPE.md`](03_GOAL_AND_SCOPE.md) | Propozycja celu, zakresu i tytułu pracy (PL/EN) | Zespół + promotor (do akceptacji) |
| [`04_LITERATURE_AND_MARKET_RESEARCH_PLAN.md`](04_LITERATURE_AND_MARKET_RESEARCH_PLAN.md) | PLAN researchu rynkowego/technologicznego — bez fikcyjnej bibliografii | Autor rozdziału 1 (Aktualny stan wiedzy) |
| [`05_REQUIREMENTS_MATRIX.md`](05_REQUIREMENTS_MATRIX.md) | Pełna tabela wymagań funkcjonalnych i niefunkcjonalnych, zweryfikowana z kodem | Autor rozdziału Metodyka |
| [`06_UML_AND_DIAGRAMS.md`](06_UML_AND_DIAGRAMS.md) | Diagramy UML (use case, klas, komponentów, deployment, sequence) jako kod Mermaid | Autor rozdziału Metodyka/Realizacja |
| [`07_DATABASE_AND_ERD.md`](07_DATABASE_AND_ERD.md) | Pełna analiza `schema.prisma`, ERD, decyzje projektowe | Autor projektu bazy danych |
| [`08_ARCHITECTURE.md`](08_ARCHITECTURE.md) | Rzeczywista architektura systemu, trade-offs | Autor rozdziału Architektura |
| [`09_RECOMMENDATION_SYSTEM.md`](09_RECOMMENDATION_SYSTEM.md) | Realny algorytm rekomendacji (content/collaborative/social) rozpisany z kodu | Autor najmocniejszego fragmentu pracy |
| [`10_SECURITY.md`](10_SECURITY.md) | Realne mechanizmy bezpieczeństwa, threat/mechanism/verification | Autor rozdziału Bezpieczeństwo |
| [`11_TESTING_AND_RESULTS.md`](11_TESTING_AND_RESULTS.md) | Materiał do rozdziału testowego, ze zweryfikowanymi liczbami i realnymi znalezionymi błędami | Autor rozdziału Testowanie |
| [`12_PERFORMANCE.md`](12_PERFORMANCE.md) | Cache, TTL, Redis, indeksy — bez wymyślonych benchmarków | Autor fragmentu o wydajności |
| [`13_IMPLEMENTATION_CHAPTER_GUIDE.md`](13_IMPLEMENTATION_CHAPTER_GUIDE.md) | Co opisać per moduł, które pliki, czego NIE wklejać | Autor rozdziału Realizacja |
| [`14_SCREENSHOT_AND_FIGURE_PLAN.md`](14_SCREENSHOT_AND_FIGURE_PLAN.md) | Lista potrzebnych screenshots z uzasadnieniem każdego | Osoba robiąca zrzuty ekranu |
| [`15_DEPLOYMENT_AND_OPERATION.md`](15_DEPLOYMENT_AND_OPERATION.md) | Opis production Docker/Caddy — ze statusem "prepared, nie deployed" | Autor rozdziału Wdrożenie |
| [`16_TEAM_WORK_TEMPLATE.md`](16_TEAM_WORK_TEMPLATE.md) | Szablon Arkusza Podziału Prac — bez wymyślonych %/nazwisk | Cały zespół |
| [`17_PROJECT_TIMELINE.md`](17_PROJECT_TIMELINE.md) | Harmonogram as-built na podstawie Git history | Autor rozdziału Organizacja pracy |
| [`18_REVIEWER_RISK_CHECKLIST.md`](18_REVIEWER_RISK_CHECKLIST.md) | Surowy checklist typowych błędów prac inżynierskich | Wszyscy, przed złożeniem |
| [`19_DEFENSE_QUESTIONS.md`](19_DEFENSE_QUESTIONS.md) | ~50 pytań na obronę z krótkimi punktami odpowiedzi | Każdy autor, indywidualnie |
| [`20_DIPLOMA_CARD_DRAFT.md`](20_DIPLOMA_CARD_DRAFT.md) | Draft Karty Pracy Dyplomowej | Osoba składająca dokumenty formalne |
| [`21_CDV_FORMATTING_CHECKLIST.md`](21_CDV_FORMATTING_CHECKLIST.md) | Checklist formatowania wg wymagań CDV | Redaktor końcowy |
| [`22_AI_USAGE_NOTES.md`](22_AI_USAGE_NOTES.md) | Wewnętrzne notatki o użyciu AI + wymóg oświadczenia | Cały zespół, przed złożeniem |
| [`23_OPEN_QUESTIONS_FOR_TEAM_AND_PROMOTER.md`](23_OPEN_QUESTIONS_FOR_TEAM_AND_PROMOTER.md) | Wszystko, czego nie można ustalić z repozytorium + znalezione problemy techniczne | Zespół + promotor |
| [`24_TRACEABILITY_MATRIX.md`](24_TRACEABILITY_MATRIX.md) | Requirement → Use Case → Implementacja → Test → Status | Autor Metodyki/Testowania, do obrony |

## Co jest zweryfikowane w kodzie, a co wymaga decyzji

- **Zweryfikowane w kodzie** (bezpieczne do użycia bez dalszej weryfikacji):
  liczby modułów/endpointów, schemat bazy danych, stack technologiczny,
  liczby testów (na dzień przygotowania tego pakietu), algorytm rekomendacji,
  mechanizmy bezpieczeństwa, struktura Docker/Caddy, status deploymentu.
- **Wymaga źródeł naukowych/rynkowych** — rozdział 1 pracy (Aktualny stan
  wiedzy): porównanie z IMDb/Letterboxd/Trakt, uzasadnienie wyboru
  technologii cytatami z dokumentacji/literatury. Patrz plan w dokumencie 04
  — **nie została przygotowana żadna bibliografia**, to zadanie dla zespołu.
- **Wymaga decyzji zespołu/promotora**: tytuł pracy, podział ról i procent
  wkładu, harmonogram z konkretnymi datami, finalny zestaw diagramów UML,
  sposób opisania użycia AI, deadline, data obrony. Patrz dokument 23.

## Różnice: plan vs. implementacja (skrót — pełna lista w dokumencie 01, §7–8)

Zweryfikowane w repozytorium:

- ✅ **Dodano ponad pierwotny zakres**: person/actor/director pages, reset
  hasła, change password, delete account, blocking users, reports/moderation,
  spoiler flag na recenzjach, pełna produkcyjna konfiguracja Docker + Caddy,
  Swagger/OpenAPI.
- ⚠️ **Redis** cacheuje wyłącznie publiczne dane katalogu TMDB (popular,
  trending, details, genres, people) — cache-aside na poziomie kontrolera
  (`TmdbController`), nie sesje/feed.
- ❌ **Nie zaimplementowano**: żadnego modelu Machine Learning (algorytm
  rekomendacji jest w pełni deterministyczny, oparty na wagach — patrz
  dokument 09), dziennika/custom lists, realnego zewnętrznego wdrożenia na
  VPS (konfiguracja jest przygotowana, ale `docker compose` nie był
  uruchomiony na żadnym publicznym serwerze).
- ❓ Wcześniejsze dokumenty projektowe/założenia poza repozytorium (jeśli
  istnieją u zespołu) nie były dostępne w tej sesji — zespół musi
  samodzielnie porównać je z powyższym i dokumentem 01.

## Jak korzystać z tego pakietu

1. Zacznij od `01_PROJECT_SOURCE_OF_TRUTH.md` — to mapa całej implementacji.
2. Użyj `02_THESIS_STRUCTURE.md` do zaplanowania spisu treści i podziału prac.
3. Dla każdego rozdziału pracy sprawdź odpowiedni plik techniczny z tabeli
   powyżej.
4. Przed złożeniem pracy przejdź `18_REVIEWER_RISK_CHECKLIST.md` i
   `21_CDV_FORMATTING_CHECKLIST.md`.
5. Przed obroną przejdź `19_DEFENSE_QUESTIONS.md`.

## Najmocniejsze elementy projektu do wyeksponowania w pracy i podczas obrony

Na podstawie finalnego repozytorium (nie wcześniejszych założeń) — to, co
faktycznie wyróżnia Cineorya technicznie, nie tylko funkcjonalnie:

1. **Wielokryterialny system ocen** (5 niezależnych kryteriów + spoiler
   flag) — dokument 01, §6 "Ratings"; dokument 05, WF-15–18.
2. **Hybrydowy, w pełni deterministyczny system rekomendacji** (content +
   collaborative + social + cold-start fallback, z jawnymi, wyjaśnialnymi
   `reasons`) — dokument 09. To prawdopodobnie najmocniejszy pojedynczy
   fragment do pokazania na obronie — konkretne wzory, nie czarna skrzynka.
3. **Social graph z poprawnie znormalizowanym modelem przyjaźni** —
   `Friendship.userAId/userBId` zapobiegające duplikatom w obu kierunkach
   nawet pod współbieżnością — dokument 07.
4. **Redis cache-aside z rzeczywiście zweryfikowanym graceful
   degradation** — nie tylko "mamy fallback w kodzie", ale realny test
   cold-start bez Redis + reconnect bez restartu API — dokument 11, §7.
5. **Rozbudowany auth/security** — rotacja refresh tokenów, SHA-256 hash
   + `timingSafeEqual`, `RolesGuard` re-czytający rolę z bazy (nie z JWT),
   rate limiting per-endpoint — dokument 10.
6. **Pełna piramida testów** — 301 unit + 54 backend E2E + 70 Playwright
   (3 viewporty), z realnymi błędami znalezionymi przez testy (nie
   wymyślonymi) — dokument 11.
7. **Browser QA na realnych kontach, 3 szerokościach ekranu** — nie tylko
   testy API.
8. **Produkcyjna architektura Docker** — multi-stage builds, Caddy z
   automatycznym TLS, izolacja sieciowa (tylko 80/443 publiczne), backup/
   restore — dokument 15. Zweryfikowana lokalnie, ze znalezionymi i
   naprawionymi realnymi problemami infrastrukturalnymi (dokument 11, §8).
9. **Integracja TMDB z lazy-loading lokalnej bazy** — `(tmdbId,
   mediaType)` jako compound identity, `findOrCreateMovie` — dokument 07.
10. **Modular monolith z jasną granicą modułów** (16 modułów NestJS) —
    dokument 08.
11. **Traceability między wymaganiami a implementacją** — dokument 24,
    pełna macierz Requirement → Use Case → kod → test → status.

**Nie budować pracy głównie wokół CRUD-u i formularzy** — wyżej wymienione
elementy wymagały realnych decyzji inżynierskich (modelowanie danych,
algorytm, odporność na awarie, bezpieczeństwo), to powinno być centrum
rozdziałów Realizacja/Architektura/Testowanie.

## Czym nie wolno się chwalić bez dowodu ("Claims requiring evidence")

Każde z poniższych stwierdzeń, jeśli pojawi się w pracy, **wymaga** źródła,
testu, pomiaru — albo złagodzenia sformułowania. Bez tego to pusty
marketing, łatwy do złapania przez recenzenta.

| Stwierdzenie | Co jest wymagane, żeby je użyć | Status w Cineorya |
|---|---|---|
| „highly scalable” / „wysoce skalowalna” | test obciążeniowy, architektura horyzontalnego skalowania | NIE zweryfikowane — nie używać bez pomiaru |
| „industry standard” / „standard przemysłowy” | odniesienie do konkretnego standardu z cytowaniem | Używać tylko dla konkretnych technologii (np. "Docker jest powszechnie stosowanym standardem konteneryzacji [cytowanie]"), nie dla całej aplikacji |
| „better than IMDb” / „lepsza niż IMDb” | zmierzone, zdefiniowane kryterium porównania | NIE — użyć sformułowania z dokumentu 04 ("analiza wykazała, że...") |
| „unique on the market” / „unikalna na rynku” | wyczerpujący research rynkowy | NIE zweryfikowane — dokument 04 jest tylko planem researchu |
| „secure” / „bezpieczna” (bez kwalifikatora) | opisać **konkretne** mechanizmy i ich zakres | Dokument 10 opisuje realne mechanizmy + sekcję "Ograniczenia" — używać sformułowań stamtąd, nie gołego "bezpieczna" |
| „fast” / „szybka” (bez liczby) | pomiar z metodologią | Dokument 12 — tabela pomiarowa jest pusta, brak liczb do użycia |
| „SEO optimized” | brak w repozytorium dowodu świadomej optymalizacji SEO poza domyślnym Next.js | NIE używać — brak zweryfikowanej implementacji |
| „production deployed” / „wdrożona produkcyjnie” | realny, publiczny, działający URL | **NIE** — status to PREPARED, nie DEPLOYED (dokument 01, §15; dokument 15) |
| „AI-powered” | realne użycie modelu AI w działającej funkcji aplikacji | NIE — AI było używane jako wsparcie w procesie tworzenia (dokument 22), nie jest częścią działającej logiki aplikacji |
| „machine-learning recommendation system” / „system rekomendacji oparty na ML” | realny model/trening/uczenie | **NIE — algorytm jest w pełni deterministyczny, bez ML** (dokument 09). To jedno z najważniejszych zastrzeżeń w całym pakiecie. |
