# 06 — Diagramy UML (plan + kod Mermaid)

> Diagramy poniżej są odwzorowaniem **realnej** struktury kodu (Prisma
> schema, moduły/kontrolery NestJS, strony Next.js). Mermaid renderuje się
> natywnie w GitHub/wielu edytorach Markdown — skopiuj blok ```mermaid do
> dokumentu pracy lub wyeksportuj jako obraz (np. przez mermaid.live).

## 1. Use Case Diagram

**Cel**: pokazać interakcje trzech aktorów (Guest, User, Admin) z systemem.
**Elementy**: aktorzy + najważniejsze przypadki użycia per moduł (nie
wszystkie 42 WF z dokumentu 05 — tylko reprezentatywne, inaczej diagram jest
nieczytelny).
**Co wyjaśnić w tekście**: że User "dziedziczy" wszystkie uprawnienia Guest,
Admin dziedziczy od User (`<<include>>`/generalizacja aktorów).

```mermaid
graph TB
    Guest([Guest])
    User([User])
    Admin([Admin])

    Guest --> UC1[Przeglądanie katalogu]
    Guest --> UC2[Wyszukiwanie]
    Guest --> UC3[Przeglądanie profilu osoby]
    Guest --> UC4[Rejestracja]
    Guest --> UC5[Logowanie]

    User --> UC6[Ocena tytułu]
    User --> UC7[Zarządzanie watchlist]
    User --> UC8[Zarządzanie favorites]
    User --> UC9[Zarządzanie profilem/avatarem]
    User --> UC10[Zaproszenia do przyjaźni]
    User --> UC11[Przeglądanie activity feed]
    User --> UC12[Blokowanie użytkownika]
    User --> UC13[Zgłoszenie treści/użytkownika]
    User --> UC14[Przeglądanie rekomendacji]
    User --> UC15[Zarządzanie powiadomieniami]

    Admin --> UC16[Zarządzanie użytkownikami/rolami]
    Admin --> UC17[Moderacja recenzji]
    Admin --> UC18[Obsługa zgłoszeń]
    Admin --> UC19[Zarządzanie tytułami katalogu]
    Admin --> UC20[Przegląd statystyk]
```

## 2. Class / Domain Diagram

**Cel**: pokazać model dziedziny — realne encje z `schema.prisma`, nie
teoretyczny model. Pełna analiza z kluczami/indeksami: dokument 07.
**Co wyjaśnić**: dlaczego `Friendship` ma dwie pary pól (`requesterId`/
`addresseeId` vs. `userAId`/`userBId`) — patrz komentarz w kodzie i
dokument 07, §"Friendship".

```mermaid
classDiagram
    class User {
        +String id
        +String email
        +String username
        +String passwordHash
        +String? refreshTokenHash
        +String? avatarUrl
        +Role role
        +Int[] favoriteGenreIds
    }
    class Movie {
        +String id
        +Int tmdbId
        +String title
        +MediaType mediaType
        +Int[] genreIds
        +Float? voteAverage
    }
    class Rating {
        +Int plot
        +Int acting
        +Int visuals
        +Int music
        +Int overall
        +String? review
        +Boolean containsSpoiler
    }
    class WatchlistItem {
        +WatchStatus status
        +Int? currentSeason
        +Int? currentEpisode
    }
    class FavoriteMovie
    class Friendship {
        +String requesterId
        +String addresseeId
        +FriendshipStatus status
    }
    class Activity {
        +ActivityType type
    }
    class Notification {
        +NotificationType type
        +Boolean isRead
    }
    class Block
    class Report {
        +ReportTargetType targetType
        +ReportReason reason
        +ReportStatus status
    }

    User "1" --> "many" Rating
    User "1" --> "many" WatchlistItem
    User "1" --> "many" FavoriteMovie
    User "1" --> "many" Activity
    User "many" --> "many" Friendship : requester/addressee
    User "1" --> "many" Notification : user/actor
    User "many" --> "many" Block : blocker/blocked
    User "1" --> "many" Report : reporter/reportedUser
    Movie "1" --> "many" Rating
    Movie "1" --> "many" WatchlistItem
    Movie "1" --> "many" FavoriteMovie
    Movie "1" --> "many" Activity
    Rating "1" --> "many" Report : reportedRating
```

## 3. Component Diagram

**Cel**: architektura modułów backendu + relacja z frontendem/bazą/cache.
**Co wyjaśnić**: `MovieCatalogModule` nie ma własnego kontrolera — jest
usługą współdzieloną (importowaną przez 4 inne moduły), nie osobnym
"feature" wystawionym na zewnątrz.

```mermaid
graph LR
    subgraph Frontend [apps/web — Next.js]
        WebApp[Next.js App Router]
    end

    subgraph Backend [apps/api — NestJS]
        Auth[AuthModule]
        Users[UsersModule]
        Tmdb[TmdbModule]
        MovieCatalog[MovieCatalogModule]
        Ratings[RatingsModule]
        Watchlist[WatchlistModule]
        Friends[FriendsModule]
        Activity[ActivityModule]
        Notifications[NotificationsModule]
        Blocks[BlocksModule]
        Reports[ReportsModule]
        Recommendations[RecommendationsModule]
        Admin[AdminModule]
        Cache[CacheModule]
        PrismaM[PrismaModule]
        Mail[MailModule]
    end

    DB[(PostgreSQL)]
    RedisDB[(Redis)]
    Tmdb_ext[[TMDB API]]

    WebApp -->|REST + JWT| Auth
    WebApp --> Users
    WebApp --> Tmdb
    WebApp --> Ratings
    WebApp --> Watchlist
    WebApp --> Friends
    WebApp --> Recommendations
    WebApp --> Notifications
    WebApp --> Admin

    Ratings --> MovieCatalog
    Watchlist --> MovieCatalog
    Users --> MovieCatalog
    Admin --> MovieCatalog
    Recommendations --> Friends
    Recommendations --> Tmdb

    Tmdb --> Cache
    Cache --> RedisDB
    Tmdb --> Tmdb_ext
    MovieCatalog --> Tmdb_ext

    Auth --> PrismaM
    Users --> PrismaM
    Ratings --> PrismaM
    Watchlist --> PrismaM
    Friends --> PrismaM
    Activity --> PrismaM
    Notifications --> PrismaM
    Blocks --> PrismaM
    Reports --> PrismaM
    Recommendations --> PrismaM
    Admin --> PrismaM
    PrismaM --> DB
    Auth --> Mail
```

## 4. Deployment Diagram

**Cel**: pokazać fizyczne rozmieszczenie kontenerów w produkcji.
**Co wyjaśnić**: że to konfiguracja **zweryfikowana lokalnie**, nie
działający publiczny serwer (patrz dokument 15) — podpis diagramu w pracy
musi to jasno zaznaczać.

```mermaid
graph TB
    Internet[Internet / użytkownik]

    subgraph VPS [Serwer VPS — Ubuntu LTS, Docker]
        Caddy[Caddy :80/:443<br/>TLS + reverse proxy]
        subgraph Network [Docker internal network]
            Web[web — Next.js standalone :3000]
            Api[api — NestJS :3001]
            Pg[(postgres :5432)]
            Redis[(redis :6379)]
        end
        VolPg[/cineorya_postgres_prod_data/]
        VolUp[/cineorya_api_uploads/]
    end

    Internet -->|HTTPS 443| Caddy
    Caddy -->|WEB_DOMAIN| Web
    Caddy -->|API_DOMAIN| Api
    Api --> Pg
    Api --> Redis
    Pg --- VolPg
    Api --- VolUp
```

## 5. Sequence Diagram — Login + refresh token

**Cel**: pokazać przepływ JWT + rotację refresh tokena.
**Co wyjaśnić**: refresh token nigdy nie jest widoczny dla JS frontendu
(HttpOnly), access token żyje w pamięci/localStorage i jest odświeżany
cicho po 401.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as AuthController
    participant S as AuthService
    participant DB as PostgreSQL

    B->>A: POST /auth/login {email, password}
    A->>S: login(dto)
    S->>DB: findUnique(email)
    DB-->>S: User (passwordHash)
    S->>S: bcrypt.compare(password, passwordHash)
    S->>S: issueTokens() — sign access+refresh JWT
    S->>DB: update refreshTokenHash = sha256(refreshToken)
    S-->>A: {user, accessToken, refreshToken}
    A-->>B: 200 {user, accessToken} + Set-Cookie refresh (HttpOnly, Secure, SameSite=Lax, Path=/auth)

    Note over B: później, access token wygasł
    B->>A: GET /auth/me (Authorization: Bearer <expired>)
    A-->>B: 401
    B->>A: POST /auth/refresh (cookie wysyłana automatycznie)
    A->>S: refresh(refreshTokenFromCookie)
    S->>S: verify JWT signature/expiry
    S->>DB: findUnique(sub) — pobierz refreshTokenHash
    S->>S: timingSafeEqual(sha256(token), storedHash)
    S->>S: issueTokens() — NOWA para (rotacja)
    S->>DB: update refreshTokenHash = sha256(newRefreshToken)
    S-->>A: {user, accessToken, refreshToken}
    A-->>B: 200 + nowy Set-Cookie refresh
```

## 6. Sequence Diagram — Ocena filmu (Rating)

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as RatingsController
    participant MC as MovieCatalogService
    participant T as TmdbService
    participant DB as PostgreSQL

    B->>R: POST /ratings {tmdbId, mediaType, plot, acting, visuals, music, overall, review}
    R->>MC: findOrCreateMovie(tmdbId, mediaType)
    MC->>DB: findUnique(tmdbId_mediaType)
    alt Movie nie istnieje lokalnie
        MC->>T: getMovieDetails(tmdbId)
        T-->>MC: raw TMDB data
        MC->>DB: create Movie
    end
    MC-->>R: Movie (lokalny id)
    R->>DB: create Rating {userId, movieId, ...}
    DB-->>R: Rating
    R-->>B: 201 Rating
```

## 7. Sequence Diagram — Zaproszenie do przyjaźni

```mermaid
sequenceDiagram
    participant A_user as User A
    participant F as FriendsController
    participant S as FriendsService
    participant DB as PostgreSQL
    participant N as NotificationsService

    A_user->>F: POST /friends/requests {addresseeUsername}
    F->>S: sendRequest(requesterId, addresseeId)
    S->>DB: sprawdź istniejący Friendship / Block
    S->>DB: create Friendship {status: PENDING, userAId/userBId znormalizowane}
    S->>N: create Notification {type: FRIEND_REQUEST}
    S-->>F: Friendship
    F-->>A_user: 201

    Note over DB: User B akceptuje
    participant B_user as User B
    B_user->>F: PATCH /friends/requests/:id/accept
    F->>S: acceptRequest(id, userId)
    S->>DB: update status = ACCEPTED
    S->>N: create Notification {type: FRIEND_REQUEST_ACCEPTED}
    S-->>F: Friendship
    F-->>B_user: 200
```

## 8. Sequence Diagram — Generowanie rekomendacji

**Cel**: pokazać trzy równoległe źródła sygnału + fallback. Pełny opis
algorytmu: dokument 09.

```mermaid
sequenceDiagram
    participant B as Browser
    participant RC as RecommendationsController
    participant RS as RecommendationsService
    participant DB as PostgreSQL
    participant T as TmdbService

    B->>RC: GET /recommendations
    RC->>RS: getRecommendations(userId, query)
    RS->>DB: loadUserContext (ratings, favorites, watchlist, friendIds)
    par Content
        RS->>T: discoverMovies/discoverTv (top preferred genres)
    and Collaborative
        RS->>DB: findSimilarUsers (overlapping ratings)
        RS->>DB: getCollaborativeCandidates
    and Social
        RS->>DB: getSocialData (friends' ratings/favorites/watched)
    end
    RS->>RS: calculateContentScore / CollaborativeScore / SocialScore
    RS->>RS: calculateFinalScore (wagi 0.5/0.3/0.2 + TMDB tie-break)
    alt brak kandydatów (cold start)
        RS->>T: getTrendingMovies / getPopularTv
    end
    RS-->>RC: PaginatedRecommendations
    RC-->>B: 200
```

## 9. Activity Diagram — Reset hasła

**Cel**: pokazać pełny flow stanowy (nie tylko wywołania API).

```mermaid
flowchart TD
    Start([Użytkownik na /forgot-password]) --> Submit[Wpisuje email, submit]
    Submit --> Req[POST /auth/request-password-reset]
    Req --> Exists{Email istnieje w bazie?}
    Exists -->|Nie| Generic[Zwrot generycznej odpowiedzi<br/>bez ujawniania informacji]
    Exists -->|Tak| Token[Generuj token 32B, zapisz SHA-256 hash + TTL 30 min]
    Token --> Mail[MailService: zaloguj link resetu<br/>(dev: stdout, brak realnego SMTP)]
    Mail --> Generic
    Generic --> Wait[Użytkownik otwiera link /reset-password?token=...]
    Wait --> Submit2[Wpisuje nowe hasło, submit]
    Submit2 --> Reset[POST /auth/reset-password]
    Reset --> Valid{Token istnieje i nie wygasł?}
    Valid -->|Nie| Error[400 Bad Request]
    Valid -->|Tak| Update[bcrypt.hash nowego hasła<br/>usuń token<br/>refreshTokenHash = null]
    Update --> Done([Wszystkie sesje unieważnione<br/>użytkownik loguje się ponownie])
```

## Pytania, które recenzent może zadać o diagramy

- Czy diagram klas odpowiada realnym kluczom unikalnym (`@@unique`)? → patrz
  dokument 07.
- Czy deployment diagram pokazuje faktyczny stan (wdrożony) czy
  przygotowaną konfigurację? → **przygotowaną, zweryfikowaną lokalnie**
  (dokument 15) — musi być jasno podpisane.
- Dlaczego `MovieCatalogModule` nie ma strzałki z `WebApp` na diagramie
  komponentów? → bo nie ma własnego kontrolera, jest usługą wewnętrzną.
