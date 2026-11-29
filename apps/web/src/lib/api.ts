import {
  GenreList,
  MovieDetails,
  PaginatedResult,
  MovieCard,
  PersonCard,
  PersonDetails,
  TvDetails,
} from '@/types/catalog';
import {
  PublicRating,
  Rating,
  RatingInput,
  RatingSummary,
  RatingUpdateInput,
} from '@/types/ratings';
import { CurrentUser } from '@/types/auth';
import {
  WatchlistItem,
  WatchlistUpdateInput,
  WatchlistUpsertInput,
} from '@/types/watchlist';
import {
  FavoriteMovieCard,
  MyProfile,
  PublicProfile,
  UpdateProfileInput,
} from '@/types/profile';
import {
  Friend,
  FriendRequest,
  FriendshipStatusValue,
  UserSearchResult,
} from '@/types/friends';
import { FeedItem } from '@/types/feed';
import { PaginatedRecommendations } from '@/types/recommendations';
import { PaginatedNotifications } from '@/types/notifications';
import {
  AdminReview,
  AdminStats,
  AdminTitle,
  AdminUserDetail,
  AdminUserSummary,
  PaginatedAdmin,
  UpdateTitleInput,
} from '@/types/admin';
import { BlockedUser } from '@/types/blocks';
import { AdminReport, CreateReportInput, ReportStatus } from '@/types/reports';
import { Role } from '@/types/auth';
import { getAccessToken, setAccessToken } from './auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  // The backend's rate limiter answers with a raw "ThrottlerException: Too
  // Many Requests" — meaningless to users, so translate it here once for
  // every form (login, register, password reset, …).
  if (response.status === 429) {
    const retryAfter = Number(response.headers.get('Retry-After'));
    const wait =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? `${Math.ceil(retryAfter)} second${Math.ceil(retryAfter) === 1 ? '' : 's'}`
        : 'a minute';
    return `Too many attempts. Please wait ${wait} and try again.`;
  }
  try {
    const data = await response.json();
    if (data?.message) {
      return Array.isArray(data.message)
        ? data.message.join(', ')
        : String(data.message);
    }
  } catch {
    // Response had no JSON body — fall through to the generic message.
  }
  return `Request failed with status ${response.status}`;
}

/**
 * Several endpoints that return nothing (mark-read, reject request, …)
 * answer 200 with an EMPTY body rather than 204. Calling response.json()
 * on that throws "Unexpected end of JSON input", which turned a successful
 * action into a visible error. Read the body as text and only parse it when
 * there is something to parse.
 */
async function parseSuccessBody<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/**
 * Low-level fetch wrapper. Always sends cookies (needed for the HttpOnly
 * refresh cookie on /auth/* routes) and surfaces backend error messages.
 * Does not attach an access token or retry on 401 — see `authRequest` below
 * for that.
 */
async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response), response.status);
  }

  return parseSuccessBody<T>(response);
}

function buildQuery(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

// Deduplicates concurrent refresh attempts so parallel 401s only trigger one
// POST /auth/refresh call.
let refreshPromise: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = request<{ accessToken: string }>('/auth/refresh', {
      method: 'POST',
    })
      .then((res) => {
        setAccessToken(res.accessToken);
        return res.accessToken;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/**
 * Fetch wrapper for endpoints that require a logged-in user. Attaches the
 * current access token automatically and, on a 401, attempts exactly one
 * silent refresh (via the HttpOnly cookie) before retrying the request once.
 * If the refresh also fails, the access token is cleared and the original
 * 401 is rethrown — callers end up logged out, never stuck in a loop.
 */
async function authRequest<T>(
  path: string,
  options: RequestInit = {},
  isRetry = false,
): Promise<T> {
  const token = getAccessToken();

  try {
    return await request<T>(path, {
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && !isRetry) {
      const newToken = await performRefresh();
      if (newToken) {
        return authRequest<T>(path, options, true);
      }
    }
    throw error;
  }
}

/**
 * Like `authRequest`, but for multipart file uploads — deliberately doesn't
 * go through `request()`, since that always sets `Content-Type:
 * application/json` whenever a body is present. A `FormData` body needs the
 * browser to set its own `Content-Type` (with the multipart boundary), so
 * no Content-Type header must be set manually here at all.
 */
async function authUpload<T>(
  path: string,
  formData: FormData,
  isRetry = false,
): Promise<T> {
  const token = getAccessToken();

  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!response.ok) {
    if (response.status === 401 && !isRetry) {
      const newToken = await performRefresh();
      if (newToken) {
        return authUpload<T>(path, formData, true);
      }
    }
    throw new ApiError(await parseErrorMessage(response), response.status);
  }

  return parseSuccessBody<T>(response);
}

export const authApi = {
  register: (username: string, email: string, password: string) =>
    request<{ user: CurrentUser; accessToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ user: CurrentUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => authRequest<{ success: boolean }>('/auth/logout', {
    method: 'POST',
  }),

  me: () => authRequest<CurrentUser>('/auth/me'),

  /** Exposed for an explicit, manual session refresh (e.g. refreshSession()). */
  refresh: () => performRefresh(),

  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/auth/request-password-reset', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  changePassword: (currentPassword: string, newPassword: string) =>
    authRequest<void>('/auth/change-password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const api = {
  getPopularMovies: (page = 1) =>
    request<PaginatedResult<MovieCard>>(
      `/movies/popular${buildQuery({ page })}`,
    ),

  getPopularTv: (page = 1) =>
    request<PaginatedResult<MovieCard>>(`/tv/popular${buildQuery({ page })}`),

  getTrendingMovies: (window: 'day' | 'week' = 'day', page = 1) =>
    request<PaginatedResult<MovieCard>>(
      `/movies/trending${buildQuery({ window, page })}`,
    ),

  search: (query: string, page = 1) =>
    request<PaginatedResult<MovieCard>>(
      `/search${buildQuery({ query, page })}`,
    ),

  searchPeople: (query: string, page = 1) =>
    request<PaginatedResult<PersonCard>>(
      `/search/people${buildQuery({ query, page })}`,
    ),

  discover: (params: {
    mediaType?: 'movie' | 'tv';
    genre?: number;
    year?: number;
    rating?: number;
    page?: number;
  }) => request<PaginatedResult<MovieCard>>(`/discover${buildQuery(params)}`),

  getMovieDetails: (tmdbId: number | string) =>
    request<MovieDetails>(`/movies/${tmdbId}`),

  getTvDetails: (tmdbId: number | string) =>
    request<TvDetails>(`/tv/${tmdbId}`),

  getGenres: () => request<GenreList>('/genres'),

  getPersonDetails: (tmdbId: number | string) =>
    request<PersonDetails>(`/people/${tmdbId}`),

  // Ratings & reviews (public)
  getRatingSummary: (mediaType: 'movie' | 'tv', tmdbId: number | string) =>
    request<RatingSummary>(
      `/${mediaType === 'movie' ? 'movies' : 'tv'}/${tmdbId}/rating-summary`,
    ),

  getPublicRatings: (
    mediaType: 'movie' | 'tv',
    tmdbId: number | string,
    page = 1,
  ) =>
    request<PaginatedResult<PublicRating>>(
      `/${mediaType === 'movie' ? 'movies' : 'tv'}/${tmdbId}/ratings${buildQuery({ page })}`,
    ),

  // Ratings & reviews (require the current user — auto-authenticated)
  getMyRating: (tmdbId: number | string, mediaType: 'MOVIE' | 'TV') =>
    authRequest<{ rating: Rating | null }>(
      `/ratings/me/${tmdbId}${buildQuery({ mediaType })}`,
    ),

  rate: (input: RatingInput) =>
    authRequest<Rating>('/ratings', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateRating: (id: string, input: RatingUpdateInput) =>
    authRequest<Rating>(`/ratings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteRating: (id: string) =>
    authRequest<void>(`/ratings/${id}`, { method: 'DELETE' }),

  // Watchlist (require the current user — auto-authenticated)
  getWatchlist: (params: {
    status?: string;
    mediaType?: 'MOVIE' | 'TV';
    page?: number;
  } = {}) =>
    authRequest<PaginatedResult<WatchlistItem>>(
      `/watchlist${buildQuery(params)}`,
    ),

  getWatchlistItem: (tmdbId: number | string, mediaType: 'MOVIE' | 'TV') =>
    authRequest<{ item: WatchlistItem | null }>(
      `/watchlist/${tmdbId}${buildQuery({ mediaType })}`,
    ),

  addToWatchlist: (input: WatchlistUpsertInput) =>
    authRequest<WatchlistItem>('/watchlist', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateWatchlistItem: (id: string, input: WatchlistUpdateInput) =>
    authRequest<WatchlistItem>(`/watchlist/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  removeFromWatchlist: (id: string) =>
    authRequest<void>(`/watchlist/${id}`, { method: 'DELETE' }),

  // Profile (own — require the current user) & public profile.
  getMyProfile: () => authRequest<MyProfile>('/users/me'),

  updateProfile: (input: UpdateProfileInput) =>
    authRequest<MyProfile>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return authUpload<MyProfile>('/users/me/avatar', formData);
  },

  getPublicProfile: (username: string) =>
    request<PublicProfile>(`/users/${encodeURIComponent(username)}`),

  getPublicFavorites: (username: string, page = 1) =>
    request<PaginatedResult<FavoriteMovieCard>>(
      `/users/${encodeURIComponent(username)}/favorites${buildQuery({ page })}`,
    ),

  // Favorites (require the current user — auto-authenticated)
  getMyFavorite: (tmdbId: number | string, mediaType: 'MOVIE' | 'TV') =>
    authRequest<{ favorite: FavoriteMovieCard | null }>(
      `/users/me/favorites/${tmdbId}${buildQuery({ mediaType })}`,
    ),

  addFavorite: (tmdbId: number, mediaType: 'MOVIE' | 'TV') =>
    authRequest<FavoriteMovieCard>('/users/me/favorites', {
      method: 'POST',
      body: JSON.stringify({ tmdbId, mediaType }),
    }),

  removeFavorite: (tmdbId: number | string, mediaType: 'MOVIE' | 'TV') =>
    authRequest<void>(
      `/users/me/favorites/${tmdbId}${buildQuery({ mediaType })}`,
      { method: 'DELETE' },
    ),

  // Users search (requires the current user — auto-authenticated)
  searchUsers: (query: string) =>
    authRequest<UserSearchResult[]>(`/users/search${buildQuery({ query })}`),

  // Friends (require the current user — auto-authenticated)
  sendFriendRequest: (username: string) =>
    authRequest<{ id: string; status: string }>('/friends/requests', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }),

  getFriends: () => authRequest<Friend[]>('/friends'),

  getIncomingFriendRequests: () =>
    authRequest<FriendRequest[]>('/friends/requests/incoming'),

  getOutgoingFriendRequests: () =>
    authRequest<FriendRequest[]>('/friends/requests/outgoing'),

  acceptFriendRequest: (id: string) =>
    authRequest<void>(`/friends/requests/${id}/accept`, { method: 'PATCH' }),

  rejectFriendRequest: (id: string) =>
    authRequest<void>(`/friends/requests/${id}/reject`, { method: 'PATCH' }),

  removeFriendship: (id: string) =>
    authRequest<void>(`/friends/${id}`, { method: 'DELETE' }),

  getFriendshipStatus: (username: string) =>
    authRequest<{ status: FriendshipStatusValue }>(
      `/users/${encodeURIComponent(username)}/friendship-status`,
    ),

  // Activity feed (requires the current user — auto-authenticated)
  getFeed: (page = 1) =>
    authRequest<PaginatedResult<FeedItem>>(`/feed${buildQuery({ page })}`),

  // Recommendations (requires the current user — auto-authenticated)
  getRecommendations: (
    params: { page?: number; mediaType?: 'MOVIE' | 'TV'; limit?: number } = {},
  ) =>
    authRequest<PaginatedRecommendations>(
      `/recommendations${buildQuery(params)}`,
    ),

  // Notifications (require the current user — auto-authenticated)
  getNotifications: (page = 1) =>
    authRequest<PaginatedNotifications>(
      `/notifications${buildQuery({ page })}`,
    ),

  getUnreadNotificationCount: () =>
    authRequest<{ count: number }>('/notifications/unread-count'),

  markNotificationRead: (id: string) =>
    authRequest<void>(`/notifications/${id}/read`, { method: 'PATCH' }),

  markAllNotificationsRead: () =>
    authRequest<void>('/notifications/read-all', { method: 'PATCH' }),

  deleteNotification: (id: string) =>
    authRequest<void>(`/notifications/${id}`, { method: 'DELETE' }),

  // Admin (require the current user to be ADMIN — enforced by the backend
  // regardless of what the frontend shows)
  getAdminStats: () => authRequest<AdminStats>('/admin/stats'),

  getAdminUsers: (params: { page?: number; query?: string; role?: Role } = {}) =>
    authRequest<PaginatedAdmin<AdminUserSummary>>(
      `/admin/users${buildQuery(params)}`,
    ),

  getAdminUserDetail: (id: string) =>
    authRequest<AdminUserDetail>(`/admin/users/${id}`),

  updateAdminUserRole: (id: string, role: Role) =>
    authRequest<AdminUserSummary>(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  deleteAdminUser: (id: string) =>
    authRequest<void>(`/admin/users/${id}`, { method: 'DELETE' }),

  getAdminReviews: (params: { page?: number; query?: string } = {}) =>
    authRequest<PaginatedAdmin<AdminReview>>(
      `/admin/reviews${buildQuery(params)}`,
    ),

  deleteAdminReview: (ratingId: string) =>
    authRequest<void>(`/admin/reviews/${ratingId}`, { method: 'DELETE' }),

  getAdminTitles: (
    params: { page?: number; query?: string; mediaType?: 'MOVIE' | 'TV' } = {},
  ) =>
    authRequest<PaginatedAdmin<AdminTitle>>(
      `/admin/titles${buildQuery(params)}`,
    ),

  importAdminTitle: (tmdbId: number, mediaType: 'MOVIE' | 'TV') =>
    authRequest<AdminTitle>('/admin/titles/import', {
      method: 'POST',
      body: JSON.stringify({ tmdbId, mediaType }),
    }),

  updateAdminTitle: (id: string, input: UpdateTitleInput) =>
    authRequest<AdminTitle>(`/admin/titles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  getAdminReports: (params: { page?: number; status?: ReportStatus } = {}) =>
    authRequest<PaginatedAdmin<AdminReport>>(
      `/admin/reports${buildQuery(params)}`,
    ),

  resolveAdminReport: (id: string, status: 'RESOLVED' | 'DISMISSED') =>
    authRequest<void>(`/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Account management (require the current user — auto-authenticated)
  deleteAccount: (password: string) =>
    authRequest<void>('/users/me', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    }),

  // Blocks (require the current user — auto-authenticated)
  getBlockedUsers: () => authRequest<BlockedUser[]>('/users/me/blocked'),

  blockUser: (username: string) =>
    authRequest<void>(`/users/${encodeURIComponent(username)}/block`, {
      method: 'POST',
    }),

  unblockUser: (username: string) =>
    authRequest<void>(`/users/${encodeURIComponent(username)}/block`, {
      method: 'DELETE',
    }),

  // Reports (require the current user — auto-authenticated)
  createReport: (input: CreateReportInput) =>
    authRequest<void>('/reports', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
