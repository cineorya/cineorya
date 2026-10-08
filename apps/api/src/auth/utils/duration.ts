const UNIT_TO_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const DEFAULT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Parses a JWT-style duration string (e.g. "15m", "7d") into milliseconds.
 * Falls back to 7 days if the value is missing or not in a recognized format.
 */
export function parseDurationToMs(value: string | undefined): number {
  if (!value) return DEFAULT_MS;

  const match = /^(\d+)\s*(s|m|h|d)$/.exec(value.trim());
  if (!match) return DEFAULT_MS;

  const [, amount, unit] = match;
  return Number(amount) * UNIT_TO_MS[unit];
}
