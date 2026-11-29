export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type WeekdayCode = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

/** Monday = 1 … Sunday = 7 (architecture BR-24). */
export const WEEKDAY_TO_ORDINAL: Record<WeekdayCode, number> = {
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
  sun: 7,
};

export const ORDINAL_TO_WEEKDAY: Record<number, WeekdayCode> = {
  1: 'mon',
  2: 'tue',
  3: 'wed',
  4: 'thu',
  5: 'fri',
  6: 'sat',
  7: 'sun',
};

export function occurrenceKeyFromDueDate(dueDate: string): string {
  return dueDate;
}

export function dayBefore(civilDate: string): string {
  const [y, m, d] = civilDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function addCivilDays(civilDate: string, days: number): string {
  const [y, m, d] = civilDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function addCivilMonths(civilDate: string, months: number): string {
  const [y, m, d] = civilDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const targetMonth = dt.getUTCMonth() + months;
  dt.setUTCMonth(targetMonth);
  // Clamp overflow (e.g. Jan 31 + 1 month)
  if (dt.getUTCDate() !== d) {
    dt.setUTCDate(0);
  }
  return dt.toISOString().slice(0, 10);
}

export function addCivilYears(civilDate: string, years: number): string {
  return addCivilMonths(civilDate, years * 12);
}

export function weekdayOrdinalFromCivilDate(civilDate: string): number {
  const [y, m, d] = civilDate.split('-').map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun
  return js === 0 ? 7 : js;
}

export interface MaterializeInput {
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: number[] | null;
  endDate: string | null;
  fromDueDate: string;
  existingOccurrenceKeys: Set<string>;
  skippedOccurrenceKeys: Set<string>;
  /** Inclusive look-ahead horizon (civil dates). */
  horizonDate: string;
}

export interface MaterializeCandidate {
  dueDate: string;
  occurrenceKey: string;
}

/**
 * Whether a candidate occurrence may be created (DR-03).
 */
export function canMaterializeOccurrence(
  seriesId: string,
  occurrenceKey: string,
  endDate: string | null,
  existingKeys: Set<string>,
  skippedKeys: Set<string>,
): boolean {
  void seriesId;
  if (endDate && occurrenceKey > endDate) return false;
  if (existingKeys.has(occurrenceKey)) return false;
  if (skippedKeys.has(occurrenceKey)) return false;
  return true;
}

/**
 * Compute next occurrence civil dates after fromDueDate (exclusive),
 * up to and including horizonDate, respecting endDate and skip/existing sets.
 */
export function materializeNextOccurrences(
  input: MaterializeInput,
): MaterializeCandidate[] {
  const interval = Math.max(1, input.interval || 1);
  const results: MaterializeCandidate[] = [];
  let cursor = input.fromDueDate;
  let guard = 0;

  while (guard++ < 400) {
    const next = nextOccurrenceDueDate(
      cursor,
      input.frequency,
      interval,
      input.weekdays,
    );
    if (!next) break;
    if (next > input.horizonDate) break;
    if (input.endDate && next > input.endDate) break;

    const key = occurrenceKeyFromDueDate(next);
    if (
      canMaterializeOccurrence(
        'series',
        key,
        input.endDate,
        input.existingOccurrenceKeys,
        input.skippedOccurrenceKeys,
      )
    ) {
      results.push({ dueDate: next, occurrenceKey: key });
    }
    cursor = next;
  }

  return results;
}

export function nextOccurrenceDueDate(
  fromDueDate: string,
  frequency: RecurrenceFrequency,
  interval: number,
  weekdays: number[] | null,
): string | null {
  switch (frequency) {
    case 'daily':
      return addCivilDays(fromDueDate, interval);
    case 'weekly': {
      const wanted = new Set(
        (weekdays && weekdays.length > 0
          ? weekdays
          : [weekdayOrdinalFromCivilDate(fromDueDate)]
        ).map((w) => w),
      );
      let d = addCivilDays(fromDueDate, 1);
      for (let i = 0; i < 7 * Math.max(interval, 1) + 14; i++) {
        const ord = weekdayOrdinalFromCivilDate(d);
        if (wanted.has(ord)) {
          // For interval > 1, ensure we advanced enough weeks from start
          if (interval === 1) return d;
          const daysApart = daysBetween(fromDueDate, d);
          if (daysApart >= 7 * (interval - 1) + 1) return d;
        }
        d = addCivilDays(d, 1);
      }
      return null;
    }
    case 'monthly':
      return addCivilMonths(fromDueDate, interval);
    case 'yearly':
      return addCivilYears(fromDueDate, interval);
    default:
      return null;
  }
}

function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const ms =
    Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad);
  return Math.round(ms / 86_400_000);
}

export function weekdaysFromCodes(codes: WeekdayCode[] | null | undefined): number[] | null {
  if (!codes || codes.length === 0) return null;
  return codes.map((c) => WEEKDAY_TO_ORDINAL[c]);
}

export function weekdaysToCodes(ords: number[] | null | undefined): WeekdayCode[] | null {
  if (!ords || ords.length === 0) return null;
  return ords.map((o) => ORDINAL_TO_WEEKDAY[o]).filter(Boolean);
}
