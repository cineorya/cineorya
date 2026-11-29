# 25 — Realizacja: logowanie, uwierzytelnianie, oceny i widoczność danych

> Odpowiedź na uwagi promotora (e-mail z 24.11): w części „Realizacja"
> opisać (1) jak wygląda logowanie, (2) w jaki sposób użytkownik jest
> uwierzytelniany, (3) jak technicznie zrealizowane są oceny/rankingi,
> (4) kto, kiedy i co widzi.
>
> Wszystko poniżej zweryfikowane względem kodu (stan repozytorium), nie
> względem założeń. Tekst jest szkicem do przeredagowania przez autorów
> pracy (patrz zasada w README tego katalogu).

---

## 1. Logowanie — jak wygląda od strony użytkownika

Interfejs aplikacji jest po angielsku. Użytkownik niezalogowany widzi w
nagłówku przycisk „Login" (na stronie logowania jest link do rejestracji).

| Ekran | Ścieżka | Zrzut ekranu |
|---|---|---|
| Logowanie (e-mail + hasło) | `/login` | `screenshots/login.png` |
| Rejestracja (nazwa użytkownika, e-mail, hasło) | `/register` | `screenshots/register.png` |
| Reset hasła (prośba o link) | `/forgot-password` | `screenshots/forgot-password.png` |
| Ustawienie nowego hasła z linku | `/reset-password?token=…` | — |
| Zmiana hasła / usunięcie konta (zalogowany) | `/settings` | — |

Przebieg:

1. Użytkownik podaje e-mail i hasło na `/login`. Przy błędnych danych
   widzi jeden, ogólny komunikat („Invalid email or password") — system
   nie ujawnia, czy to e-mail, czy hasło było błędne.
2. Po sukcesie aplikacja zapisuje token dostępu i przekierowuje
   użytkownika: na stronę z parametru `?redirect=` (jeśli został
   przekierowany z chronionej strony) albo na stronę główną. Stan sesji
   odtwarzany jest po odświeżeniu strony przez `GET /auth/me`.
3. Strony i funkcje osobiste (watchlist, rekomendacje, znajomi, ustawienia,
   panel admina) wymagają zalogowania — egzekwuje to API (kod 401/403),
   a nie tylko interfejs.

Wymagania dla rejestracji (`RegisterDto`): poprawny e-mail, nazwa
użytkownika ≥ 3 znaki, hasło 8–72 znaków (limit 72 wynika z tego, że
bcrypt ignoruje bajty powyżej 72). E-mail i nazwa użytkownika muszą być
unikalne (w przeciwnym razie `409 Conflict`).

> **Uwaga o linku resetu hasła:** w projekcie nie ma prawdziwego dostawcy
> e-mail (SMTP) — `MailService` zapisuje link w logu backendu
> (`[DEV EMAIL] …`). To świadome ograniczenie zakresu pracy.

---

## 2. Uwierzytelnianie — jak użytkownik jest rozpoznawany

Zastosowano schemat **JWT: krótki access token + długi refresh token**
(Passport.js, `@nestjs/jwt`).

| Element | Wartość | Gdzie przechowywany |
|---|---|---|
| Hasło | hash **bcrypt** (10 rund soli) | `User.passwordHash` w PostgreSQL |
| Access token | JWT, ważny 15 min (`JWT_ACCESS_EXPIRES_IN`), payload `{sub, email, role}` | przeglądarka: `localStorage` (`cineorya.accessToken`), wysyłany jako `Authorization: Bearer …` |
| Refresh token | JWT, ważny 7 dni (`JWT_REFRESH_EXPIRES_IN`), payload `{sub, jti}` | **ciasteczko HttpOnly** `cineorya_refresh_token` (`SameSite=Lax`, `Path=/auth`, `Secure` w produkcji) — niewidoczne dla JavaScriptu |
| Skrót refresh tokena | SHA-256 | `User.refreshTokenHash` (w bazie nie ma samego tokena) |

### Przepływ

```
Logowanie:   POST /auth/login {email, password}
             → bcrypt.compare → wystawienie pary tokenów
             → access token w JSON, refresh token w ciasteczku HttpOnly
             → w bazie zapisany sha256(refresh token)

Każde żądanie do chronionego endpointu:
             Authorization: Bearer <access>  → JwtAuthGuard → JwtStrategy
             (podpis + ważność); brak/zły token → 401

Wygaśnięcie access tokena (401):
             frontend (api.ts) automatycznie wywołuje POST /auth/refresh
             (ciasteczko jedzie samo) → nowa para tokenów (ROTACJA:
             stary refresh token przestaje działać) → powtórzenie żądania.
             Użytkownik tego nie widzi.

Wylogowanie: POST /auth/logout → refreshTokenHash = null + usunięcie
             ciasteczka → refresh token natychmiast bezużyteczny.
```

### Decyzje projektowe warte opisania

- **Dlaczego SHA-256 dla refresh tokena, a bcrypt dla hasła.** Refresh
  token to losowy JWT o wysokiej entropii, nie hasło wymyślone przez
  człowieka, więc nie wymaga wolnego, solonego hashowania; ponadto bcrypt
  obcina wejście do 72 bajtów, co unieważniłoby rotację tokenów. Hash
  porównywany jest w stałym czasie (`timingSafeEqual`).
- **Pole `jti`** w refresh tokenie gwarantuje, że każdy token jest
  unikalny, nawet wystawiony w tej samej sekundzie.
- **Zmiana hasła i reset hasła** zerują `refreshTokenHash` — wszystkie
  sesje są wylogowywane.
- **Reset hasła:** jednorazowy token (32 losowe bajty), w bazie tylko
  jego hash, ważny 30 minut; odpowiedź na prośbę o reset jest zawsze
  taka sama, więc nie da się sprawdzić, czy dany e-mail ma konto.
- **Rate limiting** (`@nestjs/throttler`): globalnie 120 żądań/min na IP;
  login i rejestracja 5/min; refresh 10/min; reset hasła 5/godz.
  Przekroczenie → `429`.
- **Role (USER / ADMIN):** rola jest w tokenie, ale `RolesGuard` przy
  każdym żądaniu admina **czyta ją ponownie z bazy** — zmiana roli działa
  natychmiast, nie dopiero po wygaśnięciu tokena.

### Znane ograniczenia (powiedzieć wprost w pracy)

- **Jedna aktywna sesja refresh na konto** — drugie logowanie na innym
  urządzeniu nadpisuje hash, więc pierwsze urządzenie po wygaśnięciu
  access tokena (do 15 min) zostanie wylogowane.
- **Access token w `localStorage`** jest odczytywalny przez JavaScript
  (ryzyko przy ataku XSS). Złagodzenie: token żyje tylko 15 minut, a
  długowieczny refresh token jest w ciasteczku HttpOnly. *(Starsze
  dokumenty w tym katalogu piszą miejscami „w pamięci" — poprawny opis to
  `localStorage`.)*
- Brak listy unieważnionych tokenów (`jti`) i brak wylogowania
  „ze wszystkich urządzeń" jako osobnej funkcji.

---

## 3. Oceny — jak działają technicznie

> W aplikacji **nie ma osobnych rankingów/list „Top N"**. Rolę
> „rankingu" pełnią: (a) ocena wielokryterialna wystawiana przez
> użytkownika, (b) uśredniona ocena społeczności przy każdym tytule,
> (c) personalne rekomendacje (dokument 09). Jeśli promotor miała na myśli
> globalną listę „najlepiej oceniane" — to funkcja nieistniejąca; należy
> to uzgodnić (dokument 23).

### Model danych (`Rating`, tabela `ratings`)

| Pole | Opis |
|---|---|
| `plot`, `acting`, `visuals`, `music`, `overall` | pięć kryteriów, liczby całkowite 1–10 |
| `review` | opcjonalny tekst recenzji |
| `containsSpoiler` | flaga ustawiana przez autora; **nie zmienia treści**, tylko ukrywa recenzję za przyciskiem „Pokaż spoiler" |
| `userId`, `movieId` | autor i tytuł; para **unikalna** `(userId, movieId)` — jeden użytkownik ma jedną ocenę danego tytułu (ponowne wysłanie = edycja) |
| `createdAt`, `updatedAt` | daty |

Tytuł (`Movie`) jest identyfikowany parą `(tmdbId, mediaType)` — ten sam
numer TMDB może należeć zarówno do filmu, jak i serialu. Lokalny rekord
`Movie` tworzy się leniwie, przy pierwszej ocenie/dodaniu do watchlisty.

Indeks `@@index([movieId, createdAt])` obsługuje listę recenzji tytułu
(filtr po `movieId`, sortowanie po dacie); unikalny indeks
`(userId, movieId)` tego nie obsłuży, bo `movieId` nie jest jego
pierwszą kolumną.

### Endpointy (`ratings.controller.ts`)

| Endpoint | Dostęp | Działanie |
|---|---|---|
| `POST /ratings` | zalogowany | utworzenie lub aktualizacja własnej oceny (upsert); **przy pierwszej ocenie** tytułu tworzy wpis w aktywności i powiadomienia dla znajomych (edycja istniejącej oceny ich nie generuje) |
| `GET /ratings/me`, `GET /ratings/me/:tmdbId` | zalogowany, tylko własne | moje oceny |
| `PATCH /ratings/:id`, `DELETE /ratings/:id` | zalogowany, **tylko autor** | edycja / usunięcie |
| `GET /movies/:tmdbId/ratings`, `GET /tv/:tmdbId/ratings` | **publiczny** | lista ocen i recenzji, strony po N sztuk, najnowsze pierwsze |
| `GET /movies/:tmdbId/rating-summary`, `GET /tv/:tmdbId/rating-summary` | **publiczny** | średnie |

### Jak liczona jest średnia ocena tytułu (`getRatingSummary`)

1. Baza liczy średnią (`AVG`) osobno dla każdego z 5 kryteriów oraz
   liczbę ocen (`COUNT`) — agregacja po stronie PostgreSQL, nie w pamięci.
2. Każda średnia zaokrąglana jest do 1 miejsca po przecinku.
3. **Ocena ogólna tytułu (`average`)** = średnia arytmetyczna tych pięciu
   średnich kryteriów (kryterium `overall` liczy się jako jedno z pięciu).
4. Brak ocen → wszystko `0`.

Przykład: średnie 8.0 / 7.0 / 9.0 / 6.0 / 8.0 → `average` = 7.6.

Dane tytułu z TMDB (opis, plakat, średnia TMDB) pochodzą z zewnętrznego
API i są buforowane w Redis; **oceny użytkowników Cineorya nigdy nie są
buforowane ani mieszane z oceną TMDB** — to dwie osobne wartości.

---

## 4. Kto, kiedy i co widzi

### 4.1 Role

- **Gość** — bez logowania.
- **Użytkownik (USER)** — zalogowany.
- **Znajomy** — użytkownik z zaakceptowanym zaproszeniem (`Friendship`).
- **Administrator (ADMIN)** — rola nadawana ręcznie
  (`pnpm admin:promote`) lub przez innego admina.

### 4.2 Macierz widoczności

| Dane / funkcja | Gość | Użytkownik | Znajomy | Admin |
|---|:--:|:--:|:--:|:--:|
| Katalog filmów i seriali, szczegóły, obsada, strony osób | ✔ | ✔ | ✔ | ✔ |
| Publiczne oceny i recenzje tytułu (z nazwą użytkownika i avatarem) | ✔ | ✔ | ✔ | ✔ |
| Średnia ocena tytułu (`rating-summary`) | ✔ | ✔ | ✔ | ✔ |
| Publiczny profil `/users/:username`: liczba ocen, średnia, liczniki watchlisty, ulubione, ostatnie oceny i obejrzane | ✔ | ✔ | ✔ | ✔ |
| Wyszukiwanie użytkowników | ✖ | ✔ | ✔ | ✔ |
| Własne oceny, edycja/usuwanie | ✖ | tylko swoje | — | tylko usuwanie cudzych recenzji (moderacja) |
| Własny watchlist i postęp seriali | ✖ | tylko swój | ✖ | ✖ |
| Rekomendacje | ✖ | tylko własne | ✖ | ✖ |
| Powiadomienia | ✖ | tylko własne | ✖ | ✖ |
| Lista znajomych, zaproszenia | ✖ | tylko własne | — | ✖ |
| **Feed aktywności** (`/feed`) | ✖ | **tylko działania swoich znajomych** | — | ✖ |
| Zgłoszenie recenzji/użytkownika, blokowanie | ✖ | ✔ | ✔ | ✔ |
| Panel admina: statystyki, użytkownicy, recenzje, zgłoszenia, tytuły | ✖ | ✖ (`403`) | ✖ | ✔ |

### 4.3 Kiedy dane stają się widoczne

- **Ocena** jest publiczna **od razu po zapisaniu** — nie ma trybu
  „prywatna ocena" ani moderacji przed publikacją.
- **Aktywność** (np. „X ocenił film Y") trafia do feedu **znajomych**
  i generuje im powiadomienie w chwili **pierwszego** wystawienia oceny
  danego tytułu.
- **Edycja** oceny aktualizuje to, co widzą wszyscy (bez nowego wpisu w
  feedzie); **usunięcie** konta
  usuwa jego oceny, watchlistę i ulubione (kaskadowo).
- **Powiadomienia** (zaproszenie do znajomych, akceptacja, ocena
  znajomego) docierają do odbiorcy **bez przeładowania strony, w ciągu
  ok. 10 s**: dzwonek odpytuje lekki endpoint
  `GET /notifications/unread-count` co 10 s, gdy karta jest widoczna (w
  tle odpytywanie jest wstrzymane), oraz natychmiast po powrocie do karty.
  Gdy licznik rośnie, frontend odświeża zależne dane (zaproszenia, status
  znajomości, listę znajomych, feed). Świadomy wybór zamiast WebSocketów
  — prostsza architektura przy skali projektu.
- Recenzja oznaczona jako spoiler jest widoczna dla wszystkich, ale
  zasłonięta w interfejsie do czasu kliknięcia.
- **Rekomendacje** używają ocen i znajomych użytkownika, ale pokazują
  tylko jemu, wraz z uzasadnieniem (`reasons`).

### 4.4 Jak to jest wymuszane

- **Autoryzacja po stronie serwera**, nie ukrywanie przycisków w UI:
  `JwtAuthGuard` na każdym endpoincie osobistym; każda operacja na
  zasobie sprawdza, czy `userId` z tokena jest jego właścicielem
  (edycja/usunięcie oceny, watchlista).
- **Admin:** `RolesGuard` + ponowne odczytanie roli z bazy.
- **Dane osobowe w odpowiedziach publicznych** są ograniczone do nazwy
  użytkownika i avatara. Odpowiedzi auth (`sanitizeUser`) nie zawierają
  hasha hasła, hasha refresh tokena ani tokenów resetu; e-mail dostaje
  tylko właściciel konta (o sobie).

### 4.5 Ograniczenia (do świadomego opisania w pracy)

- **Profile i oceny są zawsze publiczne** — brak ustawienia „profil
  prywatny" (decyzja zakresowa).
- **Blokada użytkownika** (`Block`) działa na zaproszenia do znajomych
  (blokuje wysyłanie w obie strony), ale **nie ukrywa** publicznych ocen
  ani profilu zablokowanej osoby.
- Feed pokazuje wyłącznie znajomych — nie ma „globalnego" feedu.

---

## 5. Gdzie w kodzie

| Temat | Plik |
|---|---|
| Rejestracja, logowanie, refresh, logout, reset hasła | `apps/api/src/auth/auth.service.ts`, `auth.controller.ts` |
| Weryfikacja access tokena | `auth/strategies/jwt.strategy.ts`, `auth/guards/jwt-auth.guard.ts` |
| Ciasteczko refresh | `auth.controller.ts` (`setRefreshCookie`) |
| Rate limiting | `app.module.ts` (globalny), `auth.controller.ts` (`@Throttle`) |
| Role admina | `admin/guards/roles.guard.ts` |
| Oceny, średnie | `ratings/ratings.service.ts`, `ratings.controller.ts`, `schema.prisma` (`Rating`) |
| Publiczny profil | `users/users.service.ts` (`getPublicProfile`) |
| Feed znajomych | `activity/activity.service.ts` (`getFriendsFeed`) |
| Blokady | `blocks/blocks.service.ts`, `friends/friends.service.ts` |
| Frontend: token i ciche odświeżanie | `apps/web/src/lib/auth.ts`, `auth-context.tsx`, `api.ts` |
