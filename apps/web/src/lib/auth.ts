'use client';

import { useEffect, useState } from 'react';

// Frontend auth (login/register pages + token issuance) is not implemented yet.
// This module only defines the storage contract a future auth flow will use:
// a JWT access token stored under this key. Until that flow exists, this will
// always read back `null`, and rating UI correctly falls back to a
// "log in to rate" prompt instead of a fake/insecure workaround.
const ACCESS_TOKEN_KEY = 'cineorya.accessToken';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function useAccessToken(): string | null {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    // Reading localStorage (an external store) only works client-side, so
    // this intentionally syncs React state from it once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(getAccessToken());

    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACCESS_TOKEN_KEY) {
        setToken(event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return token;
}
