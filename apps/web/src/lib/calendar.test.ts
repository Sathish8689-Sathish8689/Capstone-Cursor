import { describe, expect, it } from 'vitest';
import { buildMonthGrid, buildWeekDays, mondayBasedWeekday } from './calendar';

describe('calendar Monday start', () => {
  it('maps JS Sunday to index 6', () => {
    // 2026-03-01 is a Sunday
    expect(mondayBasedWeekday(new Date(Date.UTC(2026, 2, 1, 12)))).toBe(6);
    // 2026-03-02 is a Monday
    expect(mondayBasedWeekday(new Date(Date.UTC(2026, 2, 2, 12)))).toBe(0);
  });

  it('month grid first column is Monday', () => {
    const days = buildMonthGrid(2026, 2, '2026-03-15');
    expect(mondayBasedWeekday(new Date(`${days[0].date}T12:00:00Z`))).toBe(0);
  });

  it('week builder returns Mon–Sun', () => {
    const week = buildWeekDays('2026-03-04', '2026-03-04'); // Wednesday
    expect(week[0].date).toBe('2026-03-02');
    expect(week[6].date).toBe('2026-03-08');
  });
});
