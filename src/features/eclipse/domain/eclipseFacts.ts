// What an eclipse does at one place, in words.
import { guessZone } from '../../../shared/gazetteer/cities';
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatOffset, offsetMinutesAt, wallTimeAt } from '../../../shared/time/timeZone';
import { type Contact, discView, type Eclipse, localEclipse } from './eclipse';
import { type LunarEclipse, localLunarEclipse } from './lunarEclipse';

export const KIND_LABEL = { total: 'Total', annular: 'Annular', partial: 'Partial', penumbral: 'Penumbral' } as const;

export const longDate = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(ms);

const pad = (n: number) => String(n).padStart(2, '0');

function clock(ms: number, zone: string): string {
  const { hour, minute } = wallTimeAt(ms, zone);
  return `${pad(hour)}:${pad(minute)}`;
}

/** A moment of the eclipse at a place, saying if the sun or moon is under the horizon then. */
const contact = ({ ms, altitude }: Pick<Contact, 'ms' | 'altitude'>, zone: string): string =>
  `${clock(ms, zone)}${altitude < 0 ? ' (below the horizon)' : `, ${Math.round(altitude)}° up`}`;

export interface PlaceFacts {
  headline: string;
  rows: [label: string, value: string][];
  /** For a solar eclipse: how the discs look at its height there. */
  disc: { x: number; y: number; radius: number } | null;
}

export function solarFacts(eclipse: Eclipse, place: LatLon): PlaceFacts {
  const local = localEclipse(eclipse, place);
  if (!local) return { headline: 'This eclipse cannot be seen from here.', rows: [], disc: null };
  const zone = guessZone(place);
  // Never round a partial eclipse up to the whole sun: the difference between 99% and 100% is day and night.
  const percent = Math.round(local.obscuration * 100);
  const covered = local.kind === 'partial' ? Math.min(99, percent) : percent;
  const central = local.centralStart && local.centralEnd;
  const seconds = central ? Math.round(((local.centralEnd?.ms ?? 0) - (local.centralStart?.ms ?? 0)) / 1000) : 0;
  const rows: [string, string][] = [
    ['Starts', contact(local.start, zone)],
    ['Greatest', contact(local.max, zone)],
    ['Ends', contact(local.end, zone)],
    ['Sun covered', `${covered}%`],
    ...(central
      ? [[`${KIND_LABEL[local.kind]} for`, `${Math.floor(seconds / 60)} min ${seconds % 60} s`] as [string, string]]
      : []),
    ['Clock', formatOffset(offsetMinutesAt(local.max.ms, zone))],
  ];
  return {
    headline: `${KIND_LABEL[local.kind]} here, ${covered}% of the sun covered.`,
    rows,
    disc: discView(local.max.ms, place),
  };
}

export function lunarFacts(eclipse: LunarEclipse, place: LatLon): PlaceFacts {
  const local = localLunarEclipse(eclipse, place);
  if (!local) return { headline: 'The moon is down here for all of this eclipse.', rows: [], disc: null };
  const zone = guessZone(place);
  return {
    headline: `${local.seen === 'whole' ? 'All' : 'Part'} of it can be seen here, up to its ${local.deepest} stage.`,
    rows: [
      ...local.contacts.map(({ label, ms, altitude }) => [label, contact({ ms, altitude }, zone)] as [string, string]),
      ['Clock', formatOffset(offsetMinutesAt(eclipse.peak, zone))],
    ],
    disc: null,
  };
}
