// Picks the day each timetable is taken from: an ordinary weekday, Saturday and Sunday, not a holiday.

import type { DayKind } from '../domain/transitDay';
import { dayKindOf, feedDates, type GtfsFeed, servicesOn } from './gtfsToDay';

const toDate = (date: string) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8)));
const fromDate = (date: Date) => date.toISOString().slice(0, 10).replaceAll('-', '');

/** How many weeks ahead are looked at. */
const WEEKS = 8;

/**
 * For each kind of day, the first date (YYYYMMDD) from `today` that runs the services most dates of that kind run.
 * A holiday runs a different set, so it is never picked. A kind of day with no service at all is left out.
 */
export function typicalDates(feeds: readonly GtfsFeed[], today: string): Partial<Record<DayKind, string>> {
  let from = today;
  let until = '99999999';
  for (const feed of feeds) {
    const dates = feedDates(feed);
    if (dates.from > from) from = dates.from;
    if (dates.until < until) until = dates.until;
  }
  const seen: Record<DayKind, Map<string, string[]>> = { weekday: new Map(), saturday: new Map(), sunday: new Map() };
  const day = toDate(from);
  for (let i = 0; i < WEEKS * 7; i++, day.setUTCDate(day.getUTCDate() + 1)) {
    const date = fromDate(day);
    if (date > until) break;
    const services = feeds.map((feed) => [...servicesOn(feed, date)].sort().join(' ')).join('|');
    if (services.replaceAll('|', '') === '') continue;
    const byServices = seen[dayKindOf(date)];
    byServices.set(services, [...(byServices.get(services) ?? []), date]);
  }
  const picked: Partial<Record<DayKind, string>> = {};
  for (const kind of ['weekday', 'saturday', 'sunday'] as const) {
    const groups = [...seen[kind].values()].sort(
      (a, b) => b.length - a.length || (a[0] ?? '').localeCompare(b[0] ?? ''),
    );
    const first = groups[0]?.[0];
    if (first) picked[kind] = first;
  }
  return picked;
}
