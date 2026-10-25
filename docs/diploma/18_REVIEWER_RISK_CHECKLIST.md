# 18 — Checklist ryzyk recenzenckich

> Surowy checklist typowych błędów prac inżynierskich. Przy każdym punkcie:
> jak Cineorya może go spełnić (na podstawie materiałów w tym pakiecie).

| # | Pytanie | Jak Cineorya może to spełnić |
|---|---|---|
| 1 | Czy cel jest konkretny? | Użyć celu z dokumentu 03 (7 punktowych mechanizmów + kryteria zrealizowania), nie ogólnika "aplikacja usprawnia korzystanie z filmów" |
| 2 | Czy wiadomo, kto jest odbiorcą? | Dokument 03, sekcja "Odbiorca" — użytkownik indywidualny analogiczny do bazy Letterboxd/Trakt |
| 3 | Czy zakres jest jednoznaczny? | Dokument 03 — jawna lista "W zakresie" / "Poza zakresem" |
| 4 | Czy każde twierdzenie o rynku ma źródło? | Dokument 04 — plan researchu, zespół musi wypełnić realnymi źródłami, zero fikcyjnych cytowań |
| 5 | Czy wybór technologii jest uzasadniony? | Dokument 04, część technologiczna — tabela alternatyw/kryteriów/uzasadnień per technologia |
| 6 | Czy przedstawiono alternatywy? | Tamże — każda kategoria (frontend/backend/DB/ORM/cache/auth/konteneryzacja/testy) ma wymienione alternatywy |
| 7 | Czy każdy diagram jest opisany? | Dokument 06 — każdy diagram ma sekcję "Cel"/"Co wyjaśnić w tekście" |
| 8 | Czy każdy rysunek jest omówiony? | Dokument 14 — każdy wiersz ma kolumnę "Dlaczego jest w pracy" |
| 9 | Czy każdy screenshot ma cel? | Tamże — zasada "nie dodawać bez wypełnionego celu" |
| 10 | Czy tabela/rysunek ma źródło? | Wszystkie tabele w tym pakiecie wskazują plik/kod źródłowy jako podstawę |
| 11 | Czy skróty są wyjaśnione przy pierwszym użyciu? | Do wykonania przez redaktora końcowego (np. TTL, JWT, CORS, RBAC) — brak automatycznej listy skrótów w tym pakiecie, zespół musi zbudować własną |
| 12 | Czy testy mają wnioski? | Dokument 11 — każda grupa testów ma kolumnę/pole "Wniosek" |
| 13 | Czy wydajność ma konkretną miarę? | Dokument 12 — jawnie **brak** zmyślonych benchmarków; tabela pomiarowa pusta do wypełnienia realnym pomiarem |
| 14 | Czy bezpieczeństwo pokazuje sposób weryfikacji? | Dokument 10 — każdy mechanizm ma kolumnę "Verification" |
| 15 | Czy wyróżnik aplikacji jest faktycznie zaimplementowany? | Dokument 01, §28 (README diploma) — każdy wymieniony wyróżnik ma odsyłacz do konkretnego kodu/pliku |
| 16 | Czy w podsumowaniu nie pojawiają się rzeczy, których wcześniej nie opisano? | Do weryfikacji manualnej przez redaktora przy finalnej redakcji — klasyczny błąd, nie można go wyeliminować automatycznie z tego pakietu |
| 17 | Czy nie ma marketingowych ogólników? | Dokument 29 (`29...` — patrz niżej, "Claims requiring evidence") zawiera listę zwrotów do unikania |
| 18 | Czy nie ma nieuzasadnionych "najlepszy"/"nowoczesny"/"wydajny"? | Tamże |
| 19 | Czy diagramy odpowiadają finalnemu kodowi? | Dokument 06 — wszystkie diagramy zbudowane z realnego `schema.prisma`/modułów NestJS, nie z pamięci/ogólnej wiedzy |

## Dodatkowe ryzyka specyficzne dla Cineorya (znalezione podczas przygotowania tego pakietu)

- **Ryzyko**: nazwanie algorytmu rekomendacji "machine learning"/"AI" —
  **nieprawda**, to deterministyczny system wag (dokument 09). Jeden z
  najłatwiejszych błędów do złapania przez recenzenta znającego temat.
- **Ryzyko**: napisanie, że aplikacja "została wdrożona" — **nieprawda na
  dzień przygotowania tego pakietu** (dokument 01, §15; dokument 15).
- **Ryzyko**: pomylenie `packages/shared` z realnie używaną warstwą
  współdzieloną — to nieużywany stub (dokument 01, §9), nie opisywać go
  jako aktywnej architektury.
- **Ryzyko**: twierdzenie o indywidualnym wkładzie % bez realnych danych —
  historia Git pokazuje jedną tożsamość (dokument 17) — zespół musi
  samodzielnie i uczciwie ustalić podział (dokument 16, 23).
- **Ryzyko**: wklejenie nieistniejących/niezweryfikowanych benchmarków
  wydajności — dokument 12 zostawia tabelę pustą celowo.

## Jak korzystać z tego checklistu

Przejść przez niego **po napisaniu**, nie tylko przed oddaniem — każdy
punkt powinien mieć konkretną odpowiedź w finalnym tekście pracy, nie
tylko w tym pakiecie technicznym.
