/**
 * A moment as a person reads it: the clock time where they are (or in `zone`), with its zone's short name, and the same
 * moment in UTC in brackets, which is what eclipse tables use: "11:54 AM PDT (18:54 UTC)".
 */
export function momentLabel(ms: number, zone?: string): string {
  const options = { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' } as const;
  let local = '';
  try {
    local = new Intl.DateTimeFormat('en-US', zone ? { ...options, timeZone: zone } : options).format(ms);
  } catch {
    // An unknown zone name leaves only UTC to show.
  }
  const utc = `${new Date(ms).toISOString().slice(11, 16)} UTC`;
  return local ? `${local} (${utc})` : utc;
}
