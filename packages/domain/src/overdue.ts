import { parseCivilDate, parseCivilTime, zonedCivilToUtc } from './timezone';

/**
 * Overdue cutoff instant in UTC (FR-09, FR-28, BR-05, DR-05).
 * - dueTime set → that local datetime in IANA TZ
 * - date-only → end of civil day (23:59:59.999 local)
 * - both null → null (no due → not overdue)
 */
export function overdueCutoffUtc(
  dueDate: string | null | undefined,
  dueTime: string | null | undefined,
  timeZone: string,
): Date | null {
  if (!dueDate) return null;
  const { year, month, day } = parseCivilDate(dueDate);
  if (dueTime) {
    const { hour, minute } = parseCivilTime(dueTime);
    return zonedCivilToUtc(year, month, day, hour, minute, 0, timeZone);
  }
  return zonedCivilToUtc(year, month, day, 23, 59, 59, timeZone);
}

export function isOverdue(params: {
  dueDate: string | null | undefined;
  dueTime: string | null | undefined;
  timeZone: string;
  status: string;
  archived: boolean;
  now?: Date;
}): boolean {
  if (params.archived) return false;
  if (params.status !== 'pending') return false;
  const cutoff = overdueCutoffUtc(params.dueDate, params.dueTime, params.timeZone);
  if (!cutoff) return false;
  const now = params.now ?? new Date();
  return now.getTime() > cutoff.getTime();
}

/** Minutes from cutoff to remindAt (signed). */
export function reminderOffsetFromDueMinutes(
  cutoff: Date,
  remindAt: Date,
): number {
  return Math.round((remindAt.getTime() - cutoff.getTime()) / 60_000);
}

export function remindAtFromOffset(
  cutoff: Date,
  offsetFromDueMinutes: number,
): Date {
  return new Date(cutoff.getTime() + offsetFromDueMinutes * 60_000);
}
