const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

// Parse a duration string like "7d", "15m", "30s", "100ms", or a bare
// millisecond count into milliseconds. Mirrors the subset of the `ms` format
// used by the JWT_*_EXPIRES_IN environment variables.
export function parseDurationMs(value: string): number {
  const match = /^\s*(\d+)\s*(ms|s|m|h|d)?\s*$/i.exec(value);
  if (!match) {
    throw new Error(`Invalid duration string: "${value}"`);
  }
  const amount = Number(match[1]);
  const unit = (match[2] ?? 'ms').toLowerCase();
  return amount * UNIT_MS[unit];
}
