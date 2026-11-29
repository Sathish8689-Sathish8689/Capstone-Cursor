/**
 * Session activity taxonomy (impl-plan §5.1).
 * Paths that do NOT refresh last_activity_at.
 */
const ACTIVITY_DENY_PREFIXES = ['/sse', '/api/health'] as const;

/** Explicit allow prefixes for authenticated user-initiated REST. */
const ACTIVITY_ALLOW_PREFIXES = [
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/reauthenticate',
  '/api/auth/email-change',
  '/api/categories',
  '/api/tasks',
  '/api/dashboard',
  '/api/preferences',
  '/api/profile',
  '/api/account',
  '/api/notifications',
] as const;

export function normalizePath(path: string): string {
  if (!path) return '/';
  const q = path.indexOf('?');
  const bare = q >= 0 ? path.slice(0, q) : path;
  if (bare.length > 1 && bare.endsWith('/')) {
    return bare.slice(0, -1);
  }
  return bare || '/';
}

export function isActivityDenied(path: string): boolean {
  const p = normalizePath(path);
  return ACTIVITY_DENY_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`),
  );
}

export function isActivityAllowed(path: string): boolean {
  if (isActivityDenied(path)) return false;
  const p = normalizePath(path);
  return ACTIVITY_ALLOW_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`),
  );
}

/** True when this request should bump session last_activity_at. */
export function shouldCountSessionActivity(
  method: string,
  path: string,
): boolean {
  const m = method.toUpperCase();
  if (m === 'OPTIONS' || m === 'HEAD') return false;
  return isActivityAllowed(path);
}

export const ACTIVITY_TAXONOMY = {
  denyPrefixes: ACTIVITY_DENY_PREFIXES,
  allowPrefixes: ACTIVITY_ALLOW_PREFIXES,
} as const;
