export type Role = 'USER' | 'ADMIN';

export interface CurrentUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  createdAt: string;
}
