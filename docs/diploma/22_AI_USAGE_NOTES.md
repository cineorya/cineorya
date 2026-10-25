# 22 — Notatki o użyciu AI (dokument wewnętrzny zespołu)

> Ten dokument jest wewnętrzny — pomaga zespołowi przygotować wymagane
> przez CDV oświadczenie o wykorzystaniu AI. **Nie zawiera żadnych
> secrets, haseł, tokenów ani prywatnych danych** — i nie powinien ich
> zawierać w żadnej wersji.

## Obszary projektu, w których AI było używane jako wsparcie

Na podstawie historii pracy nad repozytorium, asystent AI (Claude /
Claude Code) był wykorzystywany jako wsparcie w:

- **Implementacji kodu** — backend (NestJS/Prisma), frontend (Next.js/
  React), w tym logiki biznesowej (np. serwis rekomendacji) pod
  bieżącym nadzorem i z iteracyjnym review.
- **Debugowaniu** — diagnozowanie i naprawa realnych błędów (np. Redis
  reconnect, niezgodność kluczy cache React Query, problemy z Docker
  build — patrz dokument 11 dla konkretnych przykładów).
- **Generowaniu testów** — testy jednostkowe, E2E API (Jest/Supertest),
  E2E browser (Playwright).
- **Przeglądzie architektury/kodu** (code review) — identyfikacja
  problemów bezpieczeństwa, wydajności, struktury.
- **Rozwiązywaniu problemów z Docker/infrastrukturą** — konfiguracja
  multi-stage Dockerfiles, docker-compose, Caddy.
- **QA** — manualne i automatyczne testowanie funkcjonalne, dostępności
  (accessibility) i responsywności.
- **Przygotowaniu tej dokumentacji dyplomowej (docs/diploma/)** — na
  podstawie analizy realnego kodu repozytorium, bez wymyślania faktów.

## Zasady, które zespół musi stosować

1. **Finalny kod musi być przetestowany i zweryfikowany** przez zespół —
   nie wystarczy, że "AI to napisało i działa"; testy (jednostkowe, E2E,
   manualne) są dowodem weryfikacji, nie samym faktem wygenerowania kodu.
2. **Autorzy muszą rozumieć całą logikę**, którą opisują w pracy jako swój
   wkład — szczególnie istotne na obronie (dokument 19), gdzie promotor/
   recenzent może zadać pytanie o konkretny fragment kodu.
3. **Źródła naukowe i fakty rynkowe muszą być sprawdzane niezależnie** —
   żadne twierdzenie o rynku/technologii/literaturze z tego pakietu
   dokumentacyjnego (ani z żadnej innej sesji AI) nie powinno trafić do
   pracy bez samodzielnej weryfikacji źródła przez zespół (patrz
   dokument 04 — jawnie oznaczony jako PLAN, nie gotowa bibliografia).
4. **Nie kopiować wygenerowanego tekstu teoretycznego bez weryfikacji** —
   dotyczy to w szczególności rozdziału "Aktualny stan wiedzy" (teoria
   systemów rekomendacji, analiza rynku) — tam, gdzie AI mogłoby
   "uzupełnić" wiedzę ogólną bez realnego źródła, zespół musi to
   zastąpić zweryfikowanym cytowaniem lub usunąć.
5. **Wykorzystanie AI należy ujawnić zgodnie z aktualnymi zasadami CDV**
   — dokładna forma oświadczenia (które narzędzie, w jakim zakresie,
   czy wymagane jest wskazanie konkretnych promptów) wymaga sprawdzenia
   aktualnego regulaminu uczelni — **nie zgadywać formy oświadczenia**
   (patrz dokument 23, "Open questions").

## Przykładowe rodzaje promptów, które można udokumentować jako AI-assisted development

*(kategorie, nie treść konkretnych promptów z sekretami/danymi prywatnymi)*

- Debugging: "Redis nie wraca do działania po restarcie kontenera — czemu?"
- Generowanie testów: "Napisz testy jednostkowe dla serwisu rekomendacji
  pokrywające cold start."
- Przegląd architektury: "Czy modularny monolit jest uzasadniony dla tej
  skali projektu?"
- Code review: "Sprawdź, czy endpoint rejestracji jest podatny na
  enumerację kont."
- Docker troubleshooting: "Czemu obraz produkcyjny nie zawiera
  skompilowanego dist/main.js mimo że build przeszedł bez błędu?"
- QA: "Przeprowadź pełne testy end-to-end przeglądarki na trzech
  szerokościach ekranu."

## Co NIE umieszczać w żadnej wersji tego dokumentu / oświadczenia

- Żadnych rzeczywistych promptów zawierających hasła, tokeny API, dane
  osobowe czy inne sekrety.
- Żadnych fragmentów `.env`/`.env.prod` czy innych plików z realnymi
  danymi uwierzytelniającymi.
