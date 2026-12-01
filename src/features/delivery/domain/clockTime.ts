const DAY_MINUTES = 24 * 60;

/** "9:05 AM" for a time in minutes after midnight; "+1 day" is added past midnight. */
export function formatClock(minutes: number): string {
  const whole = Math.round(minutes);
  const day = Math.floor(whole / DAY_MINUTES);
  const ofDay = whole - day * DAY_MINUTES;
  const hour = Math.floor(ofDay / 60);
  const text = `${hour % 12 || 12}:${String(ofDay % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
  return day > 0 ? `${text} +${day} day` : text;
}

/** The value of a time input, "HH:MM"; empty for no time. */
export function toTimeInput(minutes: number | undefined): string {
  if (minutes === undefined) return '';
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Minutes after midnight from a time input's value; undefined if empty or invalid. */
export function fromTimeInput(value: string): number | undefined {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return undefined;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes < DAY_MINUTES ? minutes : undefined;
}
