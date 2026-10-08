'use client';

import { useSyncExternalStore } from 'react';

// Tiny external store for the access token, shared between plain modules
// (lib/api.ts's fetch helpers) and React components (via useAccessToken).
// The refresh token never lives here — it's an HttpOnly cookie the browser
// manages on its own, invisible to JavaScript.
const ACCESS_TOKEN_KEY = 'cineorya.accessToken';

let currentToken: string | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function readFromStorage(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

function ensureInitialized() {
  if (!initialized && typeof window !== 'undefined') {
    currentToken = readFromStorage();
    initialized = true;

    window.addEventListener('storage', (event) => {
      if (event.key === ACCESS_TOKEN_KEY) {
        currentToken = event.newValue;
        listeners.forEach((listener) => listener());
      }
    });
  }
}

export function getAccessToken(): string | null {
  ensureInitialized();
  return currentToken;
}

export function setAccessToken(token: string | null): void {
  ensureInitialized();
  currentToken = token;

  if (typeof window !== 'undefined') {
    try {
      if (token) {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(ACCESS_TOKEN_KEY);
      }
    } catch {
      // Ignore storage errors (e.g. private browsing) — the in-memory
      // value above still keeps the current tab working.
    }
  }

  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  ensureInitialized();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAccessToken(): string | null {
  return useSyncExternalStore(subscribe, getAccessToken, () => null);
}
