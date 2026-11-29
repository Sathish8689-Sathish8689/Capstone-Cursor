/** Monday-start calendar helpers (FR-47 / BR-24). */

export interface CalendarDay {
  date: string;
  inMonth: boolean;
  isToday: boolean;
}

/** ISO weekday: Mon=0 … Sun=6 */
export function mondayBasedWeekday(date: Date): number {
  const js = date.getUTCDay(); // Sun=0 … Sat=6
  return js === 0 ? 6 : js - 1;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

export function addDaysIso(iso: string, days: number): string {
  const d = parseIsoDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d);
}

/** Build a month grid (6×7 or fewer weeks) with Monday as first column. */
export function buildMonthGrid(year: number, monthIndex: number, todayIso?: string): CalendarDay[] {
  const today = todayIso ?? toIsoDate(new Date());
  const first = new Date(Date.UTC(year, monthIndex, 1, 12));
  const startOffset = mondayBasedWeekday(first);
  const gridStart = new Date(first);
  gridStart.setUTCDate(first.getUTCDate() - startOffset);

  const days: CalendarDay[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    const iso = toIsoDate(d);
    days.push({
      date: iso,
      inMonth: d.getUTCMonth() === monthIndex,
      isToday: iso === today,
    });
  }
  // Trim trailing week if entirely next month
  const lastWeek = days.slice(35);
  if (lastWeek.every((d) => !d.inMonth)) {
    return days.slice(0, 35);
  }
  return days;
}

/** Week starting Monday containing the given ISO date. */
export function buildWeekDays(isoDate: string, todayIso?: string): CalendarDay[] {
  const today = todayIso ?? toIsoDate(new Date());
  const d = parseIsoDate(isoDate);
  const offset = mondayBasedWeekday(d);
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - offset);
  const days: CalendarDay[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setUTCDate(monday.getUTCDate() + i);
    const iso = toIsoDate(cur);
    days.push({ date: iso, inMonth: true, isToday: iso === today });
  }
  return days;
}

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
