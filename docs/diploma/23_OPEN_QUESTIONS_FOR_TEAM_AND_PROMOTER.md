# 23 — Pytania otwarte dla zespołu / promotora

> Wszystko poniżej **nie może** zostać ustalone wyłącznie z repozytorium
> kodu — wymaga decyzji ludzi.

## Decyzje formalne / organizacyjne

- Finalny tytuł pracy (propozycja w dokumencie 03/20 — wymaga akceptacji
  promotora).
- Finalny skład zespołu (imiona, nazwiska, numery albumów).
- Faktyczny podział procentowy wkładu (dokument 16) — **historia Git
  pokazuje jedną tożsamość commitującą, nie rozdzielone wkłady per osoba**
  (dokument 17) — zespół musi samodzielnie i uczciwie ustalić, jak to
  opisać (np. czy praca była pair-programmingiem, czy jedna osoba
  commitowała w imieniu zespołu po review innych).
- Kto opisuje które rozdziały pracy pisemnej.
- Finalny deadline złożenia pracy.
- Data obrony.
- Imię i nazwisko promotora, recenzenta.

## Decyzje merytoryczne

- Czy wymagany jest konkretny, zamknięty zestaw diagramów UML (np.
  dokładnie te, które wymaga CDV), czy propozycja z dokumentu 06 jest
  wystarczająca/kompletna.
- Czy bibliografia ma być formalnie podzielona na papierową/internetową
  według aktualnych wymogów 2026/2027 (dokument 04 nie rozstrzyga tego —
  to wymaganie formalne, nie techniczne).
- Sposób opisania użycia AI w pracy — forma oświadczenia wymagana przez
  CDV (dokument 22 zawiera wyłącznie wewnętrzne notatki, nie finalne
  oświadczenie).
- Czy promotor wymaga realnego pomiaru wydajności (dokument 12 zostawia
  tabelę pomiarową pustą) — jeśli tak, kto i kiedy go wykona.
- Czy istnieją wcześniejsze wireframes/makiety UI spoza repozytorium kodu
  (dokument 02, §4.7) — jeśli tak, muszą zostać dołączone/opisane osobno.

## Zależne od realnego deploymentu (luty 2027)

- Finalny publiczny URL frontendu i API (po realnym deploymencie na VPS).
- Data realnego wdrożenia.
- Czy certyfikat TLS wydany przez Let's Encrypt (nie wewnętrzny CA Caddy)
  zostanie faktycznie zweryfikowany przed złożeniem pracy.
- Czy pełny checklist post-deployment (`docs/deployment.md`) zostanie
  wykonany i czy jego wyniki trafią do pracy (dokument 15, sekcja
  "Checklista do zaktualizowania po deploymencie").

## Technical findings (zaobserwowane podczas przygotowania tego pakietu — nie naprawione, zgodnie z instrukcją tej sesji dokumentacyjnej)

- **`packages/shared` jest nieużywanym stubem** (eksportuje tylko
  `CINEORYA_VERSION`, zero realnych importów w `apps/web`/`apps/api`) —
  istnieje w strukturze monorepo, ale nie pełni żadnej roli. Zespół
  powinien zdecydować: usunąć ten pakiet, albo faktycznie zacząć go
  wykorzystywać (np. dla współdzielonych typów DTO między frontend/
  backend), albo świadomie zostawić jako artefakt i opisać to w pracy
  jako znaną, nieistotną niekonsekwencję struktury monorepo. **Nie
  naprawiane w tej sesji** (sesja dokumentacyjna, zgodnie z instrukcją
  — zmiany w kodzie są poza zakresem).
- **`Report` "exactly one of `reportedRatingId`/`reportedUserId`" nie jest
  wymuszone na poziomie bazy danych** — tylko w `ReportsService`. To
  świadomy trade-off (Prisma nie wspiera takiego constraintu
  deklaratywnie), ale warty wymienienia jako ograniczenie przy
  ewentualnym pytaniu recenzenta o integralność danych (dokument 07, 08).
- Żadne inne nowe defekty **nie zostały znalezione** podczas tej sesji
  dokumentacyjnej poza tymi już znanymi i naprawionymi wcześniej (pełna
  lista realnie znalezionych i naprawionych błędów: dokument 11).

## Jak korzystać z tej listy

Przed złożeniem pracy przejść przez każdy punkt z zespołem/promotorem i
zamienić "TODO"/pytanie na konkretną, uzgodnioną odpowiedź w finalnym
tekście pracy.
