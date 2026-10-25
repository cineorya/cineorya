# 09 — System rekomendacji (analiza realnego kodu)

> Źródło: `apps/api/src/recommendations/recommendations.service.ts` (725
> linii, odczytane w całości). **To jest w pełni deterministyczny algorytm
> oparty na regułach i wagach — nie jest to Machine Learning.** Nie nazywać
> go w pracy "modelem ML", "AI-powered" ani podobnymi terminami bez
> zastrzeżenia, że nie ma tu uczenia maszynowego/treningu/modelu
> statystycznego dopasowywanego do danych.

## 1. Przegląd

`RecommendationsService.getRecommendations(userId, query)` zwraca
stronicowaną listę tytułów (`PaginatedRecommendations`) złożoną z trzech
niezależnie generowanych grup kandydatów, każdy oceniony trzema sygnałami
(content/collaborative/social) + niewielkim tie-breakiem popularności TMDB,
z deterministycznym fallbackiem na trending/popular przy braku kandydatów
("cold start").

## 2. Generowanie kandydatów (candidate generation)

Trzy niezależne źródła, zebrane do jednej mapy `candidates: Map<string, Candidate>`
kluczowanej przez `candidateKey(tmdbId, mediaType) = "${mediaType}:${tmdbId}"`
(ten sam wzorzec identyfikacji co w bazie danych — patrz dokument 07):

| Źródło | Metoda | Skąd dane |
|---|---|---|
| **A. Content** | `getContentCandidates()` | TMDB `discover` dla do 3 najpreferowanych gatunków użytkownika (`MAX_PREFERRED_GENRES = 3`) |
| **B. Collaborative** | `findSimilarUsers()` + `getCollaborativeCandidates()` | lokalna baza — oceny innych użytkowników o podobnym guście |
| **C. Social** | `getSocialData()` | lokalna baza — oceny/favorites/watched znajomych (status `ACCEPTED`) |

Po zebraniu: **wykluczenie** (`excludedKeys`) wszystkiego, co użytkownik już
ocenił, polubił lub ma w watchlist (w jakimkolwiek statusie) — rekomendacja
czegoś, co użytkownik już "obsłużył", nie ma wartości.

## 3. Sygnały użytkownika (`loadUserContext`)

Jedno, równoległe (`Promise.all`) ładowanie:

1. `User.favoriteGenreIds` (jawnie ustawione przez użytkownika).
2. Wszystkie `Rating` użytkownika (z `movie`).
3. Wszystkie `FavoriteMovie` użytkownika (z `movie`).
4. Wszystkie `WatchlistItem` użytkownika (tylko do wykluczeń).
5. `friendIds` — zaakceptowani znajomi (`FriendsService.getAcceptedFriendIds`).

**Preferowane gatunki** (`preferredGenreIds`) to ważona suma:
`favoriteGenreIds` (waga +1 każdy) + gatunki tytułów ocenionych
`overall >= STRONG_RATING_THRESHOLD (8)` (+1 za każde wystąpienie gatunku) +
gatunki favorites (+1 za każde wystąpienie) → sortowane malejąco po wadze,
top 3.

## 4. Content score

```
contentScore(candidateGenreIds, preferredGenreIds) =
    min(1, |candidateGenreIds ∩ preferredGenreIds| / |preferredGenreIds|)
```

0, jeśli użytkownik nie ma żadnych preferowanych gatunków lub kandydat nie
ma żadnych gatunków. 1.0, jeśli kandydat pokrywa wszystkie top-3 gatunki
użytkownika.

## 5. Collaborative score

### Podobieństwo użytkowników (`findSimilarUsers`)

Dla każdego innego użytkownika, który ocenił co najmniej
`MIN_RATING_OVERLAP (2)` tych samych tytułów co bieżący użytkownik:

```
avgDiff = Σ|myRating - theirRating| / liczba_wspólnych_tytułów
similarity = max(0, 1 - avgDiff / MAX_RATING_DIFF(9))
```

(`9` to maksymalna możliwa różnica na skali 1–10). Zatrzymywane jest
`MAX_SIMILAR_USERS (10)` najbardziej podobnych użytkowników.

### Support i score

Dla każdego tytułu, który podobny użytkownik ocenił `>= STRONG_RATING_THRESHOLD`,
sumowana jest `similarity` tego użytkownika do `collaborativeSupport[tytuł]`:

```
collaborativeScore(support) = min(1, support / COLLABORATIVE_SUPPORT_CAP(1.5))
```

## 6. Social score

Dla każdego kandydata zliczane są trzy sygnały od znajomych
(`SocialSignal`): `highRatingCount` (ocena `>= 8`), `favoriteCount`,
`watchedCount` (status `WATCHED` w watchlist). Wzór:

```
socialScore(signal) = min(1,
    signal.highRatingCount * 0.5 +
    signal.favoriteCount   * 0.3 +
    signal.watchedCount    * 0.2
)
```

(`SOCIAL_SIGNAL_WEIGHTS` w kodzie).

## 7. Komponent popularności TMDB (tie-break)

```
tieBreak = (voteAverage / 10) * 0.05   // TMDB_RATING_TIE_BREAK_WEIGHT
```

Celowo mały (max 0.05 wkładu) — żeby popularny, ale niepersonalizowany
tytuł nie przebił trafnego dopasowania treściowego/społecznego.

## 8. Finalny wzór

```
score = min(1,
    contentScore       * 0.5  +   // SCORE_WEIGHTS.content
    collaborativeScore * 0.3  +   // SCORE_WEIGHTS.collaborative
    socialScore        * 0.2  +   // SCORE_WEIGHTS.social
    (voteAverage / 10) * 0.05
)
```

Wagi 0.5/0.3/0.2 sumują się do 1.0 — content ma największą wagę, bo jest
to jedyny sygnał gwarantowany dla każdego użytkownika (przez
`favoriteGenreIds`); collaborative i social są progresywnie bardziej
"bonusowe", bo zależą od danych innych użytkowników.

Wynik sortowany: `score` desc → `rating` (voteAverage) desc → `title`
alfabetycznie (deterministyczny tie-break, bez przypadkowości).

## 9. Pseudokod (wysoki poziom)

```
function getRecommendations(userId, query):
    context = loadUserContext(userId)
    candidates = {}

    for c in getContentCandidates(context.preferredGenreIds):
        addCandidate(candidates, c)

    similarUsers = findSimilarUsers(userId, context.ratedMovieIds, context.myRatings)
    for (c, similarity) in getCollaborativeCandidates(similarUsers):
        key = addCandidate(candidates, c)
        collaborativeSupport[key] += similarity

    social = getSocialData(context.friendIds)
    for row in social.highRatings/favorites/watched:
        key = addCandidate(candidates, movieRowToCandidate(row.movie))
        socialSignals[key].bump(signal_type)

    remove(candidates, context.excludedKeys)

    items = [buildRecommendationItem(c, ...) for c in candidates]
    if items.isEmpty():
        items = getColdStartFallback(query.mediaType, context.excludedKeys)

    sort(items, by=score desc, then rating desc, then title asc)
    return paginate(items, query.page, query.limit)
```

## 10. Przykład dla fikcyjnego użytkownika

Użytkownik „Ania”:
- `favoriteGenreIds = [18]` (Drama).
- Oceniła *Film X* (gatunki `[18, 9648]` — Drama, Mystery) na `overall = 9`
  → preferowane gatunki po przeliczeniu: `18` (waga 2: +1 favoriteGenreIds,
  +1 za silną ocenę), `9648` (waga 1) → top 3 = `[18, 9648]`.
- Ma jedną znajomą „Beata” (status ACCEPTED), która oceniła *Film Y* na
  `overall = 10` (sygnał social: `highRatingCount = 1`).
- Jeden inny użytkownik „Cezary” ocenił te same 2 tytuły co Ania ze
  średnią różnicą `avgDiff = 1` → `similarity = 1 - 1/9 ≈ 0.889`; Cezary
  ocenił *Film Z* na `9` (≥ 8) → `collaborativeSupport[Film Z] ≈ 0.889`.

Dla *Filmu Y* (gatunki `[18]`, `voteAverage = 7.5`):
```
contentScore = min(1, |{18}∩{18,9648}| / 2) = 0.5
collaborativeScore = 0 (brak support)
socialScore = min(1, 1*0.5) = 0.5
tieBreak = 7.5/10 * 0.05 = 0.0375
score = 0.5*0.5 + 0*0.3 + 0.5*0.2 + 0.0375 = 0.25 + 0 + 0.1 + 0.0375 = 0.3875
```

Dla *Filmu Z* (gatunki `[9648]`, `voteAverage = 6.0`):
```
contentScore = min(1, |{9648}∩{18,9648}| / 2) = 0.5
collaborativeScore = min(1, 0.889 / 1.5) ≈ 0.593
socialScore = 0
tieBreak = 6.0/10 * 0.05 = 0.03
score = 0.5*0.5 + 0.593*0.3 + 0*0.2 + 0.03 = 0.25 + 0.178 + 0 + 0.03 = 0.458
```

→ *Film Z* wyprzedziłby *Film Y* w rankingu Ani (0.458 > 0.3875) mimo
niższej oceny TMDB — bo silniejszy sygnał kolaboratywny. *(Przykład czysto
ilustracyjny — liczby wymyślone do demonstracji wzoru, nie dane z bazy.)*

## 11. Wyjaśnienia (`reasons`)

Każdy wynik ma do 2 krótkich wyjaśnień generowanych przez `buildReasons()`
w priorytecie: dopasowany gatunek → wysoka ocena znajomego/znajomych →
"people with similar taste" (collaborative) → favorite znajomego →
"popular with your friends" (watched) → fallback "Popular right now".

## 12. Cold start / fallback

Jeśli pipeline (A+B+C minus wykluczenia) **nie zwróci żadnego kandydata**
(nowy użytkownik bez ocen/favorites/znajomych/`favoriteGenreIds`, albo
użytkownik, który już "obsłużył" wszystko, co jego sygnały by wygenerowały)
— `getColdStartFallback()` pobiera TMDB trending movies (dziennie) +
popular TV, filtruje wykluczenia, zwraca z `score = voteAverage/10` i
pojedynczym reasonem `"Trending right now"`. Błąd TMDB w tym fallbacku jest
złapany i zalogowany (`logger.warn`) — endpoint nigdy nie zwraca 500 z tego
powodu, w najgorszym razie zwraca puste wyniki.

## 13. Ograniczenia algorytmu

- **Brak uczenia/adaptacji** — wagi są stałymi w kodzie (`SCORE_WEIGHTS`,
  `SOCIAL_SIGNAL_WEIGHTS` itd.), nie są dostrajane na podstawie
  rzeczywistej skuteczności rekomendacji (brak feedback loop/A-B testów).
- **Collaborative filtering wymaga minimalnego nakładania się ocen**
  (`MIN_RATING_OVERLAP = 2`) — nowi użytkownicy z 0–1 oceną nigdy nie
  wygenerują sygnału kolaboratywnego.
- **Social signal wymaga znajomych** — użytkownik bez przyjaciół nigdy nie
  otrzyma sygnału społecznego (co jest logiczne, ale ogranicza siłę
  rekomendacji dla izolowanych kont).
- **Złożoność**: `findSimilarUsers` czyta wszystkie oceny nakładające się
  z ocenami użytkownika (`movieId IN (...)`) — przy dużej liczbie ocenionych
  tytułów i dużej bazie użytkowników może to być kosztowne zapytanie (brak
  formalnego testu wydajnościowego na realnej skali — patrz dokument 12).
- **Content candidates ograniczone do 3 gatunków** (`MAX_PREFERRED_GENRES`)
  — świadomy trade-off (nie "ściągamy cały katalog TMDB"), ale ogranicza
  różnorodność przy bardzo wąskich preferencjach.

## 14. Możliwości dalszego rozwoju

- Dynamiczne/uczące się wagi (np. na podstawie rzeczywistych kliknięć/
  interakcji z rekomendacjami — to już byłby realny krok w stronę uczenia
  maszynowego, obecnie nieobecny).
- Cache wyników rekomendacji (obecnie liczone na żywo przy każdym
  żądaniu — brak cache-aside w przeciwieństwie do `TmdbController`).
- Item-based collaborative filtering jako dodatkowy sygnał (obecnie tylko
  user-based).
