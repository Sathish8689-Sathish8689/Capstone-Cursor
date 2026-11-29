export type VersionCheckResult =
  | { ok: true }
  | { ok: false; reason: 'missing' | 'mismatch' };

/**
 * Optimistic concurrency helper (DR-02).
 * `expected` must be a finite integer matching `current`.
 */
export function checkVersion(
  current: number,
  expected: number | null | undefined,
): VersionCheckResult {
  if (expected === null || expected === undefined || !Number.isInteger(expected)) {
    return { ok: false, reason: 'missing' };
  }
  if (expected !== current) {
    return { ok: false, reason: 'mismatch' };
  }
  return { ok: true };
}

export function nextVersion(current: number): number {
  return current + 1;
}
