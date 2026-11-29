/**
 * Convert civil date/time in an IANA zone to a UTC Date.
 * Uses Intl (no external TZ dependency).
 */
export function zonedCivilToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offsetMs = getTimeZoneOffsetMs(new Date(utcGuess), timeZone);
  let instant = utcGuess - offsetMs;
  const offset2 = getTimeZoneOffsetMs(new Date(instant), timeZone);
  if (offset2 !== offsetMs) {
    instant = utcGuess - offset2;
  }
  return new Date(instant);
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return asUtc - date.getTime();
}

export function parseCivilDate(dueDate: string): {
  year: number;
  month: number;
  day: number;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
  if (!m) {
    throw new Error(`Invalid civil date: ${dueDate}`);
  }
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  };
}

export function parseCivilTime(dueTime: string): {
  hour: number;
  minute: number;
} {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(dueTime);
  if (!m) {
    throw new Error(`Invalid civil time: ${dueTime}`);
  }
  return { hour: Number(m[1]), minute: Number(m[2]) };
}
