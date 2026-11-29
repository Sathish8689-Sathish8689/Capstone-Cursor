import type { Appearance } from '../types/api';

export type ResolvedTheme = 'light' | 'dark';

const APPEARANCE_KEY = 'tm.appearance';

/** Resolve appearance preference to concrete light/dark theme. */
export function resolveTheme(
  appearance: Appearance,
  prefersDark: boolean = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false,
): ResolvedTheme {
  if (appearance === 'light') return 'light';
  if (appearance === 'dark') return 'dark';
  return prefersDark ? 'dark' : 'light';
}

/** Apply data-theme on documentElement. Must complete within 200ms of preference change. */
export function applyDocumentTheme(appearance: Appearance): ResolvedTheme {
  const start = performance.now();
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = resolveTheme(appearance, prefersDark);
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.style.colorScheme = resolved;
  const elapsed = performance.now() - start;
  if (elapsed > 200) {
    console.warn(`Theme apply took ${elapsed.toFixed(1)}ms (budget 200ms)`);
  }
  return resolved;
}

export function loadStoredAppearance(): Appearance | null {
  try {
    const v = localStorage.getItem(APPEARANCE_KEY);
    if (v === 'system' || v === 'light' || v === 'dark') return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function storeAppearance(appearance: Appearance): void {
  try {
    localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {
    /* ignore */
  }
}
