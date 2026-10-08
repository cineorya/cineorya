export interface Friend {
  id: string;
  username: string;
  avatarUrl: string | null;
  favoriteGenreIds: number[];
  friendsSince: string;
}

export interface FriendRequest {
  id: string;
  username: string;
  avatarUrl: string | null;
  createdAt: string;
}

export type FriendshipStatusValue =
  | 'NONE'
  | 'PENDING_INCOMING'
  | 'PENDING_OUTGOING'
  | 'FRIENDS';

export interface UserSearchResult {
  username: string;
  avatarUrl: string | null;
  favoriteGenreIds: number[];
}
