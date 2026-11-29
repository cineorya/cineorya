# 14 — Plan screenshots / rysunków

> Numeracja `X.X` symboliczna — zastąpić realną numeracją rozdziałów pracy.
> Każdy screenshot musi mieć cel wyjaśniony w tekście pracy w momencie
> odwołania (patrz dokument 21, formatting checklist).

| Rysunek | Strona/ekran | Co ma pokazać | Dlaczego jest w pracy | Gdzie w tekście |
|---|---|---|---|---|
| Rys. X.X | Strona główna (`/`) | Ogólny layout, nawigacja | Wprowadzenie do UI w rozdziale Realizacja | Przy opisie frontendu |
| Rys. X.X | Katalog filmów (`/movies`) | Lista z paginacją/filtrem | Dowód działania integracji TMDB | Rozdział TMDB/katalog |
| Rys. X.X | Szczegóły filmu (`/movies/[id]`) | Pełne dane tytułu + obsada | Dowód normalizacji danych TMDB | Rozdział TMDB/katalog |
| Rys. X.X | Panel wielokryterialnej oceny | 5 kryteriów + recenzja + spoiler checkbox | Główny wyróżnik aplikacji (dokument 09 README) | Rozdział Ratings |
| Rys. X.X | Widok watchlist z postępem sezonu/odcinka | Status WATCHING + inputy sezon/odcinek | Dowód funkcji TV-tracking | Rozdział Watchlist |
| Rys. X.X | Profil użytkownika | Avatar, favorites, statystyki ocen | Dowód funkcji profilu | Rozdział Users |
| Rys. X.X | Friends / Activity Feed | Lista znajomych + feed aktywności | Dowód funkcji społecznych | Rozdział Friends/Activity |
| Rys. X.X | Strona rekomendacji | Lista z `reasons` (np. "Matches your favorite Drama genre") | Dowód, że rekomendacje są wyjaśnialne, nie czarną skrzynką | Rozdział Recommendations (powiązać z dokumentem 09) |
| Rys. X.X | Powiadomienia | Lista + unread count | Dowód funkcji notifications | Rozdział Notifications |
| Rys. X.X | Panel admina — dashboard/statystyki | Statystyki systemu | Dowód panelu admina | Rozdział Admin |
| Rys. X.X | Panel admina — moderacja recenzji/reports | Kolejka zgłoszeń | Dowód moderacji | Rozdział Admin |
| Rys. X.X | Strona osoby (`/people/[id]`) | Filmografia aktora/reżysera | Dowód funkcji dodanej ponad pierwotny scope | Rozdział People |
| Rys. X.X | Ekran logowania (`/login`) i rejestracji (`/register`) — gotowe: `screenshots/login.png`, `register.png` | Jak wygląda logowanie (uwaga promotora) | Rozdział Auth, dok. 25 §1 |
| Rys. X.X | Reset hasła (`/forgot-password`) — `screenshots/forgot-password.png` | Flow odzyskiwania konta | Rozdział Auth |
| Rys. X.X | Szczegóły filmu z publicznymi ocenami — `screenshots/movie-interstellar.png` | Co widzi gość (oceny publiczne) | Dok. 25 §4 |
| Rys. X.X | Settings | Zmiana hasła / usunięcie konta | Dowód funkcji bezpieczeństwa konta | Rozdział Security/Auth |
| Rys. X.X | Swagger UI (`/docs`, tylko dev) | Specyfikacja API z Bearer auth | Dowód dokumentacji API | Rozdział Realizacja/API |
| Rys. X.X | `docker compose ps` — wszystkie serwisy `healthy` | Status kontenerów produkcyjnych | Dowód działającej konfiguracji Docker | Rozdział Wdrożenie |
| Rys. X.X | Raport Playwright (HTML, 70/70 passed) | Wynik testów E2E w przeglądarce | Dowód testowania | Rozdział Testowanie |
| Rys. X.X | Terminal: `pnpm test` / `pnpm test:e2e` (301/301, 54/54) | Wynik testów backendu | Dowód testowania | Rozdział Testowanie |
| Rys. X.X | Diagram architektury (z dokumentu 08) | Browser→Next.js→NestJS→Postgres/Redis/TMDB | Dowód zrozumienia własnej architektury | Rozdział Architektura |
| Rys. X.X | Deployment diagram (z dokumentu 06) | Caddy→web/api→postgres/redis w Docker | Dowód przygotowania do produkcji | Rozdział Wdrożenie |

## Zasada

Nie dodawać screenshota tylko dlatego, że "ładnie wygląda" — każdy wiersz
w tabeli wyżej ma kolumnę "Dlaczego jest w pracy"; jeśli zespół nie umie
jej wypełnić dla nowego screenshota, nie dodawać go.

## Uwagi techniczne dla osoby robiącej zrzuty

- Zrzuty UI robić na **zalogowanym koncie testowym** (QA accounts, nie
  realne/produkcyjne dane) — konta `qa_user_a`/`qa_user_b`/`qa_admin` z
  `apps/web/e2e-browser/helpers.ts` są dobrym punktem odniesienia dla
  danych demo (nie commitować prawdziwych danych osobowych).
- Zrzuty Swagger robić **wyłącznie w środowisku dev** (`SWAGGER_ENABLED=true`)
  — w produkcji endpoint zwraca 404 (to też może być osobny mały
  screenshot/potwierdzenie w rozdziale bezpieczeństwa, jeśli promotor
  tego wymaga).
- Zrzuty terminala (`docker compose ps`, wyniki testów) robić z realnie
  wykonanych komend, nie montować/edytować tekstu.
