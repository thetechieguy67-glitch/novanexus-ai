/**
 * Provider keys are pasted by hand, so they arrive with fingerprints:
 * a trailing newline, wrapping quotes, or a leftover "Bearer " prefix.
 * OpenRouter answers all three with 401 "User not found", which reads like an
 * account problem when it is really a string problem. Normalise on read.
 */
export function normalizeKey(raw: string | undefined | null): string {
  if (!raw) return "";
  let key = raw.trim().replace(/^Bearer\s+/i, "").trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  return key;
}

/** Short, non-reversible description of a key for diagnostics. */
export function keyFingerprint(raw: string | undefined | null): string {
  const key = normalizeKey(raw);
  if (!key) return "missing";
  const prefix = key.slice(0, 8);
  const suffix = key.slice(-4);
  return `${prefix}…${suffix} (${key.length} chars)`;
}
