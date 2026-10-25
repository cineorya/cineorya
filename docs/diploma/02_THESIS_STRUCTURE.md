# 02 — Proponowana struktura pracy inżynierskiej

> ⚠ Numeracja i wymagany zestaw sekcji **muszą być zweryfikowane z aktualnym
> wzorem pracy inżynierskiej CDV (Wirtualna Uczelnia, rok 2026/2027)** —
> poniższa struktura to punkt wyjścia podany przez zespół, nie potwierdzony
> oficjalny szablon. Jeśli materiały uczelni mówią inaczej niż poniżej,
> materiały uczelni mają pierwszeństwo.

Dla każdego punktu: **cel**, **co umieścić**, **fakty z Cineorya do
wykorzystania**, **diagramy/tabele/screenshots**, **czego NIE pisać**.

## Wstęp

- **Cel**: wprowadzić czytelnika w temat, bez szczegółów technicznych.
- **Co umieścić**: kontekst rynkowy (platformy filmowe), motywacja zespołu,
  krótkie zapowiedzenie struktury pracy.
- **Fakty z Cineorya**: nazwa projektu, jedno zdanie o głównym celu (patrz
  dokument 03), bez szczegółów implementacyjnych.
- **Diagramy**: żadne.
- **Czego NIE pisać**: szczegółów stacku technologicznego, wyników testów,
  twierdzeń marketingowych ("najlepsza aplikacja...").

## 1. Aktualny stan wiedzy

### 1.1 Rynek platform filmowych
- **Cel**: pokazać, że autorzy rozumieją kontekst rynkowy.
- **Co umieścić**: krótka charakterystyka segmentu (cataloging/rating/social
  dla filmów i seriali), skala rynku (jeśli znajdą wiarygodne źródło — nie
  wymyślać liczb).
- **Fakty z Cineorya**: żadne bezpośrednio — to research zewnętrzny, patrz
  dokument 04.
- **Czego NIE pisać**: nieuzasadnionych superlatyw, danych bez źródła.

### 1.2 Analiza istniejących rozwiązań
- **Cel**: wykazać znajomość konkurencji i umiejętność krytycznej analizy.
- **Co umieścić**: tabela porównawcza IMDb/Letterboxd/Trakt/Rotten
  Tomatoes/(TV Time) wg kryteriów z dokumentu 04 (`04_LITERATURE_AND_MARKET_RESEARCH_PLAN.md`).
- **Fakty z Cineorya**: wynik tej analizy uzasadnia decyzje z §2 (cel i
  zakres) — np. dlaczego Cineorya łączy wielokryterialne oceny z TV-tracking
  i social graph w jednym systemie.
- **Diagramy/tabele**: macierz porównawcza (tabela).
- **Czego NIE pisać**: "Cineorya jest lepsza niż X" bez konkretnego kryterium
  i dowodu; "na rynku nie istnieje nic podobnego" bez wyczerpującego researchu.

### 1.3 Technologie tworzenia współczesnych aplikacji webowych
- **Cel**: uzasadnić wybór stacku technologicznego.
- **Co umieścić**: porównanie frontend/backend/baza/ORM/cache/auth/
  konteneryzacja/testy — plan w dokumencie 04, §"Część technologiczna".
- **Fakty z Cineorya**: finalny stack z dokumentu 01, §9 — **ale uzasadnienie
  wyboru musi iść z dokumentacji technologii / literatury**, nie z samego
  faktu "tego użyliśmy".
- **Diagramy/tabele**: tabela zalety/wady per technologia.
- **Czego NIE pisać**: "wybraliśmy X, bo jest nowoczesny" bez konkretnego
  kryterium (wydajność, ekosystem, typowanie, DX, wsparcie społeczności...).

### 1.4 Systemy rekomendacji
- **Cel**: teoretyczne wprowadzenie do content-based/collaborative/hybrid
  filtering — **przed** opisem własnego algorytmu w rozdziale realizacji.
- **Co umieścić**: definicje z literatury (content-based filtering,
  collaborative filtering, cold start problem, hybrid systems).
- **Fakty z Cineorya**: żadne na tym etapie — to teoria; własny algorytm jest
  w dokumencie 09 i w rozdziale Realizacja.
- **Czego NIE pisać**: nazywania własnego algorytmu "machine learning" —
  `RecommendationsService` jest deterministyczny, bez modelu/treningu (patrz
  dokument 09). Teoria ML może być wspomniana jako kontekst, ale nie jako
  opis tego, co zaimplementowano.

### 1.5 Wnioski z analizy
- **Cel**: krótkie podsumowanie 1.1–1.4, naturalne przejście do celu pracy.
- **Co umieścić**: 1 akapit łączący wnioski z rynku/technologii/teorii
  rekomendacji z decyzjami podjętymi w projekcie.

## 2. Cel i zakres pracy
- Patrz dokument 03 — gotowa propozycja do akceptacji promotora.

## 3. Organizacja pracy w zespole

### 3.1 Role / 3.2 Podział zadań / 3.3 Harmonogram / 3.4 Organizacja współpracy
- **Cel**: wykazać, że praca była realizowana zespołowo i świadomie
  zorganizowana.
- **Co umieścić**: role (frontend/backend/dokumentacja/testy), narzędzia
  współpracy (Git, komunikacja), harmonogram.
- **Fakty z Cineorya**: Git history jest **jedynym realnym dowodem** czasu
  realizacji (patrz dokument 17) — ale historia commitów pokazuje jedną
  tożsamość autora (dwa adresy e-mail tego samego konta GitHub), nie
  rozdzielone commity per osoba. **To wymaga wyjaśnienia zespołu** (praca
  mogła być realizowana przy jednym koncie/pair programming) — nie zgadywać.
- **Czego NIE pisać**: wymyślonego podziału procentowego bez faktycznych
  danych zespołu (patrz dokument 16 i 23).

## 4. Metodyka pracy

### 4.1 Wymagania funkcjonalne / 4.2 Wymagania niefunkcjonalne
- Patrz dokument 05 (`05_REQUIREMENTS_MATRIX.md`) — pełna tabela gotowa do
  wklejenia/dostosowania.

### 4.3 Przypadki użycia
- Patrz dokument 06, sekcja "Use Case Diagram".

### 4.4 Model dziedziny / diagram klas
- Patrz dokument 06, sekcja "Class/Domain Diagram" + dokument 07 (ERD).

### 4.5 Architektura systemu
- Patrz dokument 08.

### 4.6 Projekt bazy danych
- Patrz dokument 07.

### 4.7 Projekt interfejsu
- **Co umieścić**: makiety/wireframes (jeśli istniały przed implementacją —
  zespół musi potwierdzić, czy takie materiały istnieją) ALBO opis
  finalnego UI ze screenshotami (dokument 14), jeśli makiety nie były
  tworzone formalnie.
- ⚠ **Do potwierdzenia z zespołem**: czy istnieją wcześniejsze
  wireframes/mockupy spoza repozytorium kodu.

### 4.8 Plan testów
- Patrz dokument 11 — plan + realne wyniki.

## 5. Realizacja projektu
- Patrz dokument 13 (`13_IMPLEMENTATION_CHAPTER_GUIDE.md`) — wskazówki per
  moduł, które fragmenty kodu pokazać, czego nie wklejać.

## 6. Testowanie i weryfikacja
- Patrz dokument 11.

## 7. Wdrożenie, instalacja i eksploatacja
- Patrz dokument 15. **Krytyczne**: opisać jako "przygotowane", nie
  "wdrożone" — status real deployment to NOT DONE na dzień przygotowania
  tego pakietu.

## Podsumowanie i wnioski
- **Co umieścić**: czy cel z rozdziału 2 został zrealizowany (odnieść się
  punkt po punkcie do kryteriów z dokumentu 03), ograniczenia rozwiązania
  (dokument 08, sekcja trade-offs), możliwości dalszego rozwoju.
- **Czego NIE pisać**: nowych faktów/funkcji niewspomnianych wcześniej w
  pracy (klasyczny błąd recenzencki — patrz dokument 18).

## Bibliografia / Spis rysunków / Spis tabel / Streszczenie / Abstract
- Bibliografia: patrz dokument 04 — plan researchu, **zespół musi
  samodzielnie znaleźć i zweryfikować źródła**, nic tu nie jest gotowe.
- Spis rysunków/tabel: generowany automatycznie z podpisów — patrz dokument
  21 (formatting checklist).
- Streszczenie (PL) / Abstract (EN): 1 strona, napisać na końcu, gdy treść
  pracy jest finalna — oprzeć na celu z dokumentu 03 i wynikach z
  dokumentu 11/15.

## Arkusz podziału prac
- Patrz dokument 16 — szablon, bez wymyślonych wartości.
