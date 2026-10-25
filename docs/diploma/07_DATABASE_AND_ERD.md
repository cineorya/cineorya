# 07 — Baza danych i ERD

> Źródło: `apps/api/prisma/schema.prisma` (odczytane w całości), 11 migracji
> w `apps/api/prisma/migrations/` (data pierwszej: `20261008121142_init`,
> ostatniej: `20261023101333_add_blocks_reports_spoiler_flag`).

## Pełna lista modeli

`User`, `Movie`, `Rating`, `WatchlistItem`, `FavoriteMovie`, `Friendship`,
`Activity`, `Notification`, `Block`, `Report`.

## Pełna lista enumów

```prisma
enum Role { USER ADMIN }
enum MediaType { MOVIE TV }
enum WatchStatus { PLANNED WATCHING WATCHED }
enum FriendshipStatus { PENDING ACCEPTED REJECTED }
enum ActivityType { RATED_TITLE ADDED_TO_WATCHLIST STARTED_WATCHING WATCHED_TITLE FAVORITED_TITLE }
enum NotificationType { FRIEND_REQUEST FRIEND_REQUEST_ACCEPTED FRIEND_RATED_TITLE FRIEND_WATCHED_TITLE }
enum ReportTargetType { REVIEW USER }
enum ReportReason { SPAM HARASSMENT SPOILER INAPPROPRIATE OTHER }
enum ReportStatus { PENDING RESOLVED DISMISSED }
```

## ERD (Mermaid)

```mermaid
erDiagram
    USER ||--o{ RATING : "rates"
    USER ||--o{ WATCHLIST_ITEM : "tracks"
    USER ||--o{ FAVORITE_MOVIE : "favorites"
    USER ||--o{ ACTIVITY : "generates"
    USER ||--o{ FRIENDSHIP : "requester"
    USER ||--o{ FRIENDSHIP : "addressee"
    USER ||--o{ NOTIFICATION : "recipient"
    USER ||--o{ NOTIFICATION : "actor (nullable)"
    USER ||--o{ BLOCK : "blocker"
    USER ||--o{ BLOCK : "blocked"
    USER ||--o{ REPORT : "reporter"
    USER ||--o{ REPORT : "reportedUser (nullable)"
    MOVIE ||--o{ RATING : "rated by"
    MOVIE ||--o{ WATCHLIST_ITEM : "tracked in"
    MOVIE ||--o{ FAVORITE_MOVIE : "favorited in"
    MOVIE ||--o{ ACTIVITY : "subject of"
    MOVIE ||--o{ NOTIFICATION : "subject of (nullable)"
    RATING ||--o{ REPORT : "reportedRating (nullable)"

    USER {
        string id PK
        string email UK
        string username UK
        string passwordHash
        string refreshTokenHash "nullable"
        string passwordResetTokenHash "nullable"
        datetime passwordResetTokenExpiresAt "nullable"
        string avatarUrl "nullable"
        enum role
        int_array favoriteGenreIds
    }
    MOVIE {
        string id PK
        int tmdbId "part of UK with mediaType"
        enum mediaType "part of UK with tmdbId"
        string title
        int_array genreIds
        float voteAverage "nullable"
    }
    RATING {
        string id PK
        string userId FK "UK with movieId"
        string movieId FK "UK with userId"
        int plot
        int acting
        int visuals
        int music
        int overall
        string review "nullable"
        bool containsSpoiler
    }
    WATCHLIST_ITEM {
        string id PK
        string userId FK "UK with movieId"
        string movieId FK "UK with userId"
        enum status
        int currentSeason "nullable"
        int currentEpisode "nullable"
    }
    FAVORITE_MOVIE {
        string id PK
        string userId FK "UK with movieId"
        string movieId FK "UK with userId"
    }
    FRIENDSHIP {
        string id PK
        string requesterId FK
        string addresseeId FK
        string userAId "UK with userBId, normalized"
        string userBId "UK with userAId, normalized"
        enum status
    }
    ACTIVITY {
        string id PK
        string userId FK
        string movieId FK
        enum type
        int ratingValue "nullable"
    }
    NOTIFICATION {
        string id PK
        string userId FK
        string actorId FK "nullable, onDelete SetNull"
        string movieId FK "nullable"
        enum type
        bool isRead
    }
    BLOCK {
        string id PK
        string blockerId FK "UK with blockedId"
        string blockedId FK "UK with blockerId"
    }
    REPORT {
        string id PK
        string reporterId FK
        enum targetType
        string reportedRatingId FK "nullable, exactly one of rating/user"
        string reportedUserId FK "nullable"
        enum reason
        enum status
    }
```

## Primary keys

Wszystkie modele używają `id String @id @default(uuid())` — UUID generowane
po stronie bazy/Prisma, nie auto-increment integer. Brak wyjątków.

## Unique constraints

| Model | Unique | Powód |
|---|---|---|
| `User` | `email`, `username` (osobno) | dwa niezależne identyfikatory logowania/wyświetlania |
| `Movie` | `(tmdbId, mediaType)` | **patrz niżej — kluczowa decyzja** |
| `Rating` | `(userId, movieId)` | jedna ocena per użytkownik per tytuł |
| `WatchlistItem` | `(userId, movieId)` | jeden wpis watchlist per użytkownik per tytuł |
| `FavoriteMovie` | `(userId, movieId)` | jeden wpis favorite per użytkownik per tytuł |
| `Friendship` | `(userAId, userBId)` | zapobiega duplikatowi A→B i B→A (patrz niżej) |
| `Block` | `(blockerId, blockedId)` | jedna blokada per para, jednostronna |

### Dlaczego `(tmdbId, mediaType)`, nie sam `tmdbId`

TMDB przydziela numeryczne id **niezależnie** dla filmów i seriali — ten sam
numer może oznaczać inny film i inny serial. Jeśli `Movie` miałoby unikalne
`tmdbId` samodzielnie, dwa różne tytuły (jeden MOVIE, jeden TV) o tym samym
numerze TMDB kolidowałyby przy tworzeniu lokalnego wiersza. Stąd złożony
unique index `@@unique([tmdbId, mediaType])` i identyczny wzorzec
identyfikacji używany w całym kodzie (np. `candidateKey()` w
`recommendations.service.ts`, `findOrCreateMovie(tmdbId, mediaType)` w
`movie-catalog.service.ts`).

### Friendship — normalizacja par

`Friendship` przechowuje **cztery** pola użytkowników, nie dwa:
`requesterId`/`addresseeId` (kto faktycznie wysłał/odebrał *aktualne*
zaproszenie — potrzebne biznesowo, np. kto może zaakceptować) oraz
`userAId`/`userBId` (ta sama para znormalizowana — mniejsze id
leksykograficznie zawsze jako `userAId`). Unique index działa na
znormalizowanej parze, więc zapobiega zarówno duplikatowi A→B, jak i
odwrotnemu B→A — nawet pod współbieżnymi żądaniami. Bez normalizacji
unique constraint na `(requesterId, addresseeId)` **nie** zapobiegłoby
odwrotnemu zaproszeniu (to inna para kolumn).

## Indexes (poza unique)

| Model | Index | Zapytanie, które obsługuje |
|---|---|---|
| `Rating` | `(movieId, createdAt)` | `getPublicRatings`/`getRatingSummary` — filtr po `movieId`, sort po `createdAt`; unique `(userId, movieId)` nie może tego obsłużyć (movieId nie jest lewostronną kolumną) |
| `WatchlistItem` | `(userId, status)` | `getWatchlist` filtrowana po użytkowniku + opcjonalnym statusie |
| `Friendship` | `(addresseeId, status)`, `(requesterId, status)` | `getIncomingRequests`/`getOutgoingRequests` |
| `Activity` | `(userId, createdAt)` | activity feed, sort chronologiczny |
| `Notification` | `(userId, isRead, createdAt)` | lista + unread count |
| `Report` | `(status, createdAt)` | kolejka moderacyjna admina |

## Cascade rules

| Relacja | onDelete | Uzasadnienie |
|---|---|---|
| `Rating.user`, `.movie` | `Cascade` | ocena nie ma sensu bez użytkownika/filmu |
| `WatchlistItem.user`, `.movie` | `Cascade` | analogicznie |
| `FavoriteMovie.user`, `.movie` | `Cascade` | analogicznie |
| `Friendship.requester`, `.addressee` | `Cascade` | usunięcie konta usuwa relacje |
| `Activity.user`, `.movie` | `Cascade` | wpis aktywności nie ma sensu bez podmiotu |
| `Notification.user` | `Cascade` | powiadomienie należy do odbiorcy |
| `Notification.actor` | **`SetNull`** | **wyjątek — patrz niżej** |
| `Notification.movie` | `Cascade` | |
| `Block.blocker`, `.blocked` | `Cascade` | |
| `Report.reporter`, `.reportedUser` | `Cascade` | |
| `Report.reportedRating` | `Cascade` | zgłoszenie usuniętej recenzji nie ma sensu |

### Dlaczego `Notification.actor` to `SetNull`, nie `Cascade`

Powiadomienie jest częścią historii **odbiorcy**, nie aktora. Jeśli aktor
(np. znajomy, który wywołał powiadomienie "X oceniłX film") usunie konto,
powiadomienie u odbiorcy powinno przetrwać (wyrenderowane jako ogólny wpis
bez "kto"), a nie zniknąć wraz z nieistniejącym już kontem innej osoby.

## Pytania, które recenzent może zadać o bazę

- Dlaczego UUID, nie auto-increment int? *(zespół powinien przygotować
  własną odpowiedź — typowe argumenty: brak sekwencyjnego wycieku liczby
  rekordów, łatwiejsze scalanie/migracja danych, brak kolizji między
  środowiskami)*.
- Czy `Movie` jest pełną kopią katalogu TMDB? → **Nie.** Wiersz `Movie`
  powstaje leniwie (`findOrCreateMovie`) tylko gdy użytkownik faktycznie
  wejdzie w interakcję (ocena/watchlist/favorite) z danym tytułem — katalog
  przeglądany jako Guest nigdy nie trafia do lokalnej bazy.
- Czy `genreIds`/`favoriteGenreIds` to osobne tabele (many-to-many)? → Nie,
  to natywne tablice PostgreSQL (`Int[]`) — decyzja upraszczająca schema dla
  danych, które nigdy nie wymagają własnych zapytań/joinów po stronie
  gatunku jako encji.
- Co się dzieje z `Report`, gdy ani `reportedRatingId` ani `reportedUserId`
  nie jest ustawione (albo oba)? → Prisma nie wspiera deklaratywnego
  "exactly one of" — reguła jest wymuszana w `ReportsService` na poziomie
  aplikacji, nie bazy. To ograniczenie warto wymienić jako świadomy
  trade-off (patrz dokument 08).
- Dlaczego indeks na `Rating(movieId, createdAt)` istnieje **osobno** od
  unique `(userId, movieId)`? → bo kolumny w unique indexie są w innej
  kolejności/innym celu (patrz tabela indeksów wyżej) — klasyczne pytanie o
  zrozumienie leftmost-prefix w indeksach złożonych.
