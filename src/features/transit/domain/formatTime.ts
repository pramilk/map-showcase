// Times as riders read them: "8:04 am", "25 min", "1 hr 5 min".

/** A clock time from seconds after midnight; a time past midnight is the next morning's. */
export function formatClock(seconds: number): string {
  const minutes = Math.floor((((seconds % 86_400) + 86_400) % 86_400) / 60);
  const hours = Math.floor(minutes / 60);
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour}:${String(minutes % 60).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`;
}

/** A length of time, to the minute, never "0 min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} hr ${rest} min` : `${minutes / 60} hr`;
}

/** "Monday 4 January 2027" from "2027-01-04". */
export function formatDate(iso: string, withWeekday = true): string {
  const date = new Date(`${iso}T12:00:00Z`);
  return date.toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    ...(withWeekday ? { weekday: 'long' } : {}),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
