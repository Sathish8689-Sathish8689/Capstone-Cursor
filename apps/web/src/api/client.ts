import { ApiError, type ApiErrorBody } from '../types/api';

const CSRF_KEY = 'tm.csrfToken';
const LAST_EVENT_KEY = 'tm.lastEventId';

type SessionExpiredHandler = () => void;
type ConflictHandler = (error: ApiError) => void;

let onSessionExpired: SessionExpiredHandler | null = null;
let onConflict: ConflictHandler | null = null;

export function setSessionExpiredHandler(handler: SessionExpiredHandler | null): void {
  onSessionExpired = handler;
}

export function setConflictHandler(handler: ConflictHandler | null): void {
  onConflict = handler;
}

export function getCsrfToken(): string | null {
  try {
    return sessionStorage.getItem(CSRF_KEY);
  } catch {
    return null;
  }
}

export function setCsrfToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(CSRF_KEY, token);
    else sessionStorage.removeItem(CSRF_KEY);
  } catch {
    /* ignore */
  }
}

export function getLastEventId(): string | null {
  try {
    return sessionStorage.getItem(LAST_EVENT_KEY);
  } catch {
    return null;
  }
}

export function setLastEventId(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(LAST_EVENT_KEY, id);
    else sessionStorage.removeItem(LAST_EVENT_KEY);
  } catch {
    /* ignore */
  }
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  skipCsrf?: boolean;
  /** When true, 409 is not forwarded to global conflict UI */
  suppressConflictUi?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (mutating && !options.skipCsrf) {
    const csrf = getCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const response = await fetch(path, {
    method,
    headers,
    body,
    credentials: 'include',
    signal: options.signal,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: unknown = undefined;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { code: 'PARSE_ERROR', message: text || response.statusText };
    }
  }

  if (!response.ok) {
    const errBody = (parsed as ApiErrorBody) ?? {
      code: 'UNKNOWN',
      message: response.statusText || `HTTP ${response.status}`,
    };
    const error = new ApiError(response.status, errBody);

    if (error.isUnauthorized) {
      setCsrfToken(null);
      onSessionExpired?.();
    } else if (error.isConflict && !options.suppressConflictUi) {
      onConflict?.(error);
    }

    throw error;
  }

  return parsed as T;
}

export async function ensureCsrf(): Promise<string> {
  const existing = getCsrfToken();
  if (existing) return existing;
  const res = await apiRequest<{ csrfToken: string }>('/api/auth/csrf', { skipCsrf: true });
  setCsrfToken(res.csrfToken);
  return res.csrfToken;
}
