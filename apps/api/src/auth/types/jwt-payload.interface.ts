import { Role } from '@prisma/client';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface RefreshTokenPayload {
  sub: string;
  // Ensures each issued refresh token is unique even when signed within the
  // same second, so rotation always produces a distinct token string.
  jti: string;
}
