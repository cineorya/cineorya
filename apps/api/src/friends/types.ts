export interface FriendResponse {
  id: string;
  username: string;
  avatarUrl: string | null;
  favoriteGenreIds: number[];
  friendsSince: Date;
}

export interface FriendRequestResponse {
  id: string;
  username: string;
  avatarUrl: string | null;
  createdAt: Date;
}

export type FriendshipStatusValue =
  | 'NONE'
  | 'PENDING_INCOMING'
  | 'PENDING_OUTGOING'
  | 'FRIENDS';
