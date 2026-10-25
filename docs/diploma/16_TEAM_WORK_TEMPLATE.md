# 16 — Szablon Arkusza Podziału Prac

> ⚠ Żadne wartości procentowe i żadne przypisania konkretnym osobom nie są
> wypełnione — to świadome. Git history tego repozytorium pokazuje jedną
> tożsamość commitującą (dwa adresy e-mail tego samego konta GitHub), nie
> rozdzielone wkłady per osoba — zespół musi samodzielnie ustalić i wpisać
> rzeczywisty podział pracy (patrz też dokument 23, "Open questions").

## Instrukcja wypełnienia

- Każdy wiersz reprezentuje obszar pracy.
- Suma wartości procentowych **w każdym wierszu** musi wynosić 100%.
- Użyć etykiet `Autor 1` / `Autor 2` / `Autor 3` / `Autor 4 (opcjonalnie)` —
  zamienić na realne imiona/nazwiska dopiero po ustaleniu finalnego
  składu zespołu i podziału.
- Pole `TODO` oznacza wartość, której nie można wypełnić bez decyzji
  zespołu.

## Szablon

| Obszar pracy | Autor 1 | Autor 2 | Autor 3 | Autor 4 (opcjonalnie) | Suma |
|---|---|---|---|---|---|
| Wstęp | TODO % | TODO % | TODO % | TODO % | 100% |
| Aktualny stan wiedzy | TODO % | TODO % | TODO % | TODO % | 100% |
| Cel i zakres | TODO % | TODO % | TODO % | TODO % | 100% |
| Metodyka | TODO % | TODO % | TODO % | TODO % | 100% |
| Frontend (implementacja) | TODO % | TODO % | TODO % | TODO % | 100% |
| Backend (implementacja) | TODO % | TODO % | TODO % | TODO % | 100% |
| Dokumentacja inżynierii oprogramowania (UML/ERD) | TODO % | TODO % | TODO % | TODO % | 100% |
| Opis projektu (Realizacja) | TODO % | TODO % | TODO % | TODO % | 100% |
| Testowanie | TODO % | TODO % | TODO % | TODO % | 100% |
| Wdrożenie/instalacja/eksploatacja | TODO % | TODO % | TODO % | TODO % | 100% |
| Podsumowanie | TODO % | TODO % | TODO % | TODO % | 100% |
| Edycja/redakcja całości | TODO % | TODO % | TODO % | TODO % | 100% |
| Inne *(opisać co)* | TODO % | TODO % | TODO % | TODO % | 100% |

## Uwaga dot. faktycznego wkładu technicznego

Niezależnie od tego, jak zespół wypełni powyższą tabelę dla celów
formalnych uczelni, warto żeby każdy autor umiał **realnie** odpowiedzieć
na pytania o konkretne fragmenty kodu, które deklaruje jako swój wkład —
patrz dokument 19 (pytania na obronę), gdzie promotor/recenzent może
zapytać o szczegóły implementacji przypisanej danej osobie.

⚠ **Do potwierdzenia z zespołem i promotorem**: czy CDV wymaga, by Arkusz
Podziału Prac odzwierciedlał rzeczywisty podział commitów w repozytorium,
czy jest to deklaracja niezależna od samego Git-a (np. gdy praca była
pisana na jednym koncie/pair programming, co wygląda na przypadek tego
repozytorium — patrz dokument 17).
