// What the panel says about the sun and moon on one day at one place.
import { moonAt, moonDay, phaseName } from '../../../shared/astro/moon';
import { type DayBounds, phaseOf, sunAngle, sunDay } from '../../../shared/astro/solar';
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatOffset, offsetMinutesAt, wallTimeAt } from '../../../shared/time/timeZone';

const pad = (n: number) => String(n).padStart(2, '0');

/** "05:43" on the clocks of the zone, or "none". */
export function clockTime(ms: number | null, zone: string): string {
  if (ms === null) return 'none';
  const { hour, minute } = wallTimeAt(ms, zone);
  return `${pad(hour)}:${pad(minute)}`;
}

/** The date in the zone at that instant, as "2026-06-21". */
export function dateIn(ms: number, zone: string): string {
  const { year, month, day } = wallTimeAt(ms, zone);
  return `${year}-${pad(month)}-${pad(day)}`;
}

export const zoneLabel = (zone: string, ms: number): string => {
  const offset = formatOffset(offsetMinutesAt(ms, zone));
  return zone.startsWith('Etc/') || zone === 'UTC' ? offset : `${zone.replaceAll('_', ' ')} (${offset})`;
};

export interface SunFacts {
  /** "Daylight", "Civil twilight" and so on, at the chosen moment. */
  now: string;
  rows: [label: string, value: string][];
}

export function sunFacts(instant: number, bounds: DayBounds, place: LatLon, zone: string): SunFacts {
  const day = sunDay(bounds, place);
  const { elevation, azimuth } = sunAngle(instant, place);
  const moon = moonAt(instant);
  const moonTimes = moonDay(bounds, place);
  const time = (ms: number | null) => clockTime(ms, zone);
  const always =
    day.state === 'up-all-day' ? 'The sun does not set' : day.state === 'down-all-day' ? 'The sun does not rise' : null;
  const hours = Math.floor(day.daylightMinutes / 60);
  return {
    now: phaseOf(elevation),
    rows: [
      ['Sunrise', always ?? time(day.sunrise)],
      ['Sunset', always ?? time(day.sunset)],
      ['Daylight', `${hours} h ${pad(day.daylightMinutes % 60)} min`],
      ['First and last light', `${time(day.civil.up)} and ${time(day.civil.down)}`],
      ['Highest', day.noon === null ? 'none' : `${time(day.noon)}, ${Math.round(day.noonElevation ?? 0)}° up`],
      ['Sun now', `${Math.round(elevation)}° up, bearing ${Math.round(azimuth)}°`],
      ['Moon', `${phaseName(moon.phaseAngle)}, ${Math.round(moon.illumination * 100)}% lit`],
      ['Moonrise and set', `${time(moonTimes.rise)} and ${time(moonTimes.set)}`],
    ],
  };
}
