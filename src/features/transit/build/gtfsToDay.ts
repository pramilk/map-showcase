// Turns GTFS feeds into one day's timetable (transitDay.ts). Several feeds can be joined: their ids are kept apart by
// the feed's name, and stops of different feeds are linked later by walking, as any nearby stops are.

import {
  type DayKind,
  feedId,
  type TransitAgency,
  type TransitDay,
  type TransitRoute,
  type VehicleKind,
} from '../domain/transitDay';
import { csvRows, readCsv } from './csv';
import { simplify, stopCuts } from './shapes';

/** A feed's files, by name, such as 'stops.txt'; null for a file the feed lacks. */
export interface GtfsFeed {
  id: string;
  read(file: string): string | null;
}

export class GtfsError extends Error {}

const required = (feed: GtfsFeed, file: string) => {
  const text = feed.read(file);
  if (text === null) throw new GtfsError(`Feed ${feed.id} has no ${file}.`);
  return text;
};

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

/** The day of the week of a YYYYMMDD date. */
const weekday = (date: string) =>
  DAYS[new Date(Date.UTC(+date.slice(0, 4), +date.slice(4, 6) - 1, +date.slice(6, 8))).getUTCDay()] ?? 'sunday';

export const dayKindOf = (date: string): DayKind => {
  const day = weekday(date);
  return day === 'saturday' || day === 'sunday' ? day : 'weekday';
};

/** The services that run on `date` (YYYYMMDD), from calendar.txt and its exceptions in calendar_dates.txt. */
export function servicesOn(feed: GtfsFeed, date: string): Set<string> {
  const day = weekday(date);
  const running = new Set<string>();
  const calendar = feed.read('calendar.txt');
  if (calendar) {
    readCsv(calendar, (get) => {
      if (get(day) === '1' && get('start_date') <= date && date <= get('end_date')) running.add(get('service_id'));
    });
  }
  const exceptions = feed.read('calendar_dates.txt');
  if (exceptions) {
    readCsv(exceptions, (get) => {
      if (get('date') !== date) return;
      if (get('exception_type') === '1') running.add(get('service_id'));
      else if (get('exception_type') === '2') running.delete(get('service_id'));
    });
  }
  return running;
}

/** The first and last dates (YYYYMMDD) the feed has service on. */
export function feedDates(feed: GtfsFeed): { from: string; until: string } {
  const info = feed.read('feed_info.txt');
  const stated = info ? csvRows(info, ['feed_start_date', 'feed_end_date'])[0] : undefined;
  if (stated?.feed_start_date && stated.feed_end_date) {
    return { from: stated.feed_start_date, until: stated.feed_end_date };
  }
  let from = '99999999';
  let until = '00000000';
  const widen = (start: string, end: string) => {
    if (start && start < from) from = start;
    if (end && end > until) until = end;
  };
  const calendar = feed.read('calendar.txt');
  if (calendar) readCsv(calendar, (get) => widen(get('start_date'), get('end_date')));
  const exceptions = feed.read('calendar_dates.txt');
  if (exceptions) readCsv(exceptions, (get) => get('exception_type') === '1' && widen(get('date'), get('date')));
  if (from > until) throw new GtfsError(`Feed ${feed.id} has no service dates.`);
  return { from, until };
}

const KINDS: Record<number, VehicleKind> = {
  0: 'tram',
  1: 'subway',
  2: 'rail',
  3: 'bus',
  4: 'ferry',
  5: 'cable',
  6: 'gondola',
  7: 'funicular',
  11: 'trolleybus',
  12: 'monorail',
};

/** GTFS route_type, including the extended codes (100s rail, 400s metro, 700s bus, 900s tram, 1000s water...). */
export function vehicleKind(routeType: string): VehicleKind {
  const type = Number(routeType);
  const basic = KINDS[type];
  if (basic) return basic;
  const family = Math.floor(type / 100);
  if (family === 1 || family === 3) return 'rail';
  if (family === 4 || family === 5 || family === 6) return 'subway';
  if (family === 7 || family === 2) return 'bus';
  if (family === 8) return 'trolleybus';
  if (family === 9) return 'tram';
  if (family === 10 || family === 12) return 'ferry';
  if (family === 13) return 'gondola';
  if (family === 14) return 'funicular';
  return 'bus';
}

/** Seconds after midnight for "H:MM:SS" (hours may pass 24); NaN when blank. */
export function secondsOf(time: string): number {
  const parts = time.trim().split(':');
  if (parts.length !== 3) return Number.NaN;
  const [hours, minutes, seconds] = parts.map(Number) as [number, number, number];
  return hours * 3600 + minutes * 60 + seconds;
}

const color = (value: string) => (/^[0-9a-f]{6}$/i.test(value) ? `#${value.toLowerCase()}` : '');
const isoDate = (date: string) => `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;

export interface DayOptions {
  region: string;
  /** YYYYMMDD. */
  date: string;
  /** Told about each trip left out, and why. */
  onSkip?: (reason: string) => void;
}

/** The longest a trip may take: its times are stored as 16-bit seconds from its start. */
const LONGEST_TRIP = 0xffff;

/** Whether a vehicle arrives before it leaves at each stop, and reaches each stop after leaving the one before. */
function inOrder(arrivals: readonly number[], departures: readonly number[]): boolean {
  const start = departures[0] as number;
  for (let i = 0; i < arrivals.length; i++) {
    const arrival = arrivals[i] as number;
    const departure = departures[i] as number;
    if (Number.isNaN(arrival) || Number.isNaN(departure) || departure < arrival) return false;
    if (i > 0 && arrival < (departures[i - 1] as number)) return false;
    if (departure - start > LONGEST_TRIP) return false;
  }
  return true;
}

interface StopTime {
  sequence: number;
  stop: number;
  arrival: number;
  departure: number;
}

interface BuiltTrip {
  id: string;
  route: number;
  /** Its shape, as an index into the day's shapes, or -1. */
  shape: number;
  headsign: number;
  stops: number[];
  arrivals: number[];
  departures: number[];
}

/** Blank times between timed stops are filled in evenly, as GTFS allows for stops that are not timepoints. */
export function fillTimes(times: number[]): number[] {
  const filled = [...times];
  let last = -1;
  for (let i = 0; i < filled.length; i++) {
    if (Number.isNaN(filled[i])) continue;
    if (last >= 0 && i - last > 1) {
      const from = filled[last] as number;
      const step = ((filled[i] as number) - from) / (i - last);
      for (let j = last + 1; j < i; j++) filled[j] = Math.round(from + step * (j - last));
    }
    last = i;
  }
  return filled;
}

export function gtfsToDay(feeds: readonly GtfsFeed[], { region, date, onSkip }: DayOptions): TransitDay {
  if (feeds.length === 0) throw new GtfsError('No feeds to build from.');
  const agencies: TransitAgency[] = [];
  const routes: TransitRoute[] = [];
  const routeIds: string[] = [];
  const stopNames: string[] = [];
  const stopIds: string[] = [];
  const lat: number[] = [];
  const lon: number[] = [];
  const headsigns: string[] = [];
  const headsignIndex = new Map<string, number>();
  const trips: BuiltTrip[] = [];
  const shapes: Shape[] = [];
  let validFrom = '00000000';
  let validUntil = '99999999';
  let timeZone = '';

  for (const feed of feeds) {
    const dates = feedDates(feed);
    if (dates.from > validFrom) validFrom = dates.from;
    if (dates.until < validUntil) validUntil = dates.until;

    const agencyIndex = new Map<string, number>();
    for (const row of csvRows(required(feed, 'agency.txt'), [
      'agency_id',
      'agency_name',
      'agency_url',
      'agency_timezone',
    ])) {
      agencyIndex.set(row.agency_id ?? '', agencies.length);
      agencies.push({ name: row.agency_name ?? '', url: row.agency_url ?? '' });
      timeZone ||= row.agency_timezone ?? '';
    }
    const onlyAgency = agencyIndex.size === 1 ? [...agencyIndex.values()][0] : undefined;

    const routeIndex = new Map<string, number>();
    readCsv(required(feed, 'routes.txt'), (get) => {
      routeIndex.set(get('route_id'), routes.length);
      routeIds.push(feedId(feed.id, get('route_id')));
      const short = get('route_short_name').trim();
      const long = get('route_long_name').trim();
      routes.push({
        name: short || long,
        description: (short ? long : '') || get('route_desc').trim(),
        kind: vehicleKind(get('route_type')),
        color: color(get('route_color')),
        textColor: color(get('route_text_color')),
        agency: agencyIndex.get(get('agency_id')) ?? onlyAgency ?? 0,
      });
    });

    // Stations are left out: vehicles stop at their platforms, which are stops of their own.
    const stopIndex = new Map<string, number>();
    readCsv(required(feed, 'stops.txt'), (get) => {
      const type = get('location_type');
      if (type !== '' && type !== '0') return;
      const latitude = Number(get('stop_lat'));
      const longitude = Number(get('stop_lon'));
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      stopIndex.set(get('stop_id'), stopNames.length);
      stopIds.push(feedId(feed.id, get('stop_id')));
      stopNames.push(get('stop_name').trim());
      lat.push(Math.round(latitude * 1e6));
      lon.push(Math.round(longitude * 1e6));
    });

    const services = servicesOn(feed, date);
    const running = new Map<string, { route: number; headsign: string; shape: string }>();
    readCsv(required(feed, 'trips.txt'), (get) => {
      const route = routeIndex.get(get('route_id'));
      if (route === undefined || !services.has(get('service_id'))) return;
      running.set(get('trip_id'), { route, headsign: get('trip_headsign').trim(), shape: get('shape_id') });
    });

    const calls = new Map<string, StopTime[]>();
    readCsv(required(feed, 'stop_times.txt'), (get) => {
      const trip = get('trip_id');
      if (!running.has(trip)) return;
      const stop = stopIndex.get(get('stop_id'));
      if (stop === undefined) return;
      const arrival = secondsOf(get('arrival_time'));
      const departure = secondsOf(get('departure_time'));
      let list = calls.get(trip);
      if (!list) {
        list = [];
        calls.set(trip, list);
      }
      list.push({
        sequence: Number(get('stop_sequence')),
        stop,
        arrival: Number.isNaN(arrival) ? departure : arrival,
        departure: Number.isNaN(departure) ? arrival : departure,
      });
    });

    const shapeIndex = readShapes(feed, new Set([...running.values()].map((trip) => trip.shape)), shapes);

    for (const [id, list] of calls) {
      const trip = running.get(id);
      if (!trip || list.length < 2) continue;
      list.sort((a, b) => a.sequence - b.sequence);
      const arrivals = fillTimes(list.map((call) => call.arrival));
      const departures = fillTimes(list.map((call) => call.departure));
      // A trip with no time at its ends cannot be placed in the day.
      if (Number.isNaN(departures[0]) || Number.isNaN(arrivals[arrivals.length - 1])) continue;
      const fixedArrivals = arrivals.map((time, i) => (Number.isNaN(time) ? (departures[i] as number) : time));
      const fixedDepartures = departures.map((time, i) => (Number.isNaN(time) ? (arrivals[i] as number) : time));
      if (!inOrder(fixedArrivals, fixedDepartures)) {
        onSkip?.(`trip ${id} of ${feed.id} has times out of order`);
        continue;
      }
      let headsign = headsignIndex.get(trip.headsign);
      if (headsign === undefined) {
        headsign = headsigns.length;
        headsignIndex.set(trip.headsign, headsign);
        headsigns.push(trip.headsign);
      }
      trips.push({
        id: feedId(feed.id, id),
        route: trip.route,
        shape: shapeIndex.get(trip.shape) ?? -1,
        headsign,
        stops: list.map((call) => call.stop),
        arrivals: fixedArrivals,
        departures: fixedDepartures,
      });
    }
  }

  return packDay(trips, shapes, {
    region,
    kind: dayKindOf(date),
    date: isoDate(date),
    validFrom: isoDate(validFrom),
    validUntil: isoDate(validUntil),
    timeZone,
    agencies,
    routes,
    routeIds,
    stopNames,
    stopIds,
    headsigns,
    stopLat: Int32Array.from(lat),
    stopLon: Int32Array.from(lon),
  });
}

/** A shape's points, in microdegrees. */
interface Shape {
  lon: number[];
  lat: number[];
}

/** Metres per degree of latitude; longitude is scaled by the cosine of the latitude. */
const METRES_PER_DEGREE = 111_320;

/** Reads the shapes the day's trips use, simplified, into `shapes`; returns their indexes by shape_id. */
function readShapes(feed: GtfsFeed, wanted: Set<string>, shapes: Shape[]): Map<string, number> {
  const index = new Map<string, number>();
  const text = feed.read('shapes.txt');
  if (!text) return index;
  const points = new Map<string, { sequence: number; lat: number; lon: number }[]>();
  readCsv(text, (get) => {
    const id = get('shape_id');
    if (!wanted.has(id)) return;
    let list = points.get(id);
    if (!list) {
      list = [];
      points.set(id, list);
    }
    list.push({
      sequence: Number(get('shape_pt_sequence')),
      lat: Number(get('shape_pt_lat')),
      lon: Number(get('shape_pt_lon')),
    });
  });
  for (const [id, list] of points) {
    list.sort((a, b) => a.sequence - b.sequence);
    const scale = Math.cos(((list[0]?.lat ?? 0) * Math.PI) / 180);
    const kept = simplify(
      list.map((point) => point.lon * METRES_PER_DEGREE * scale),
      list.map((point) => point.lat * METRES_PER_DEGREE),
    );
    index.set(id, shapes.length);
    shapes.push({
      lon: kept.map((i) => Math.round((list[i]?.lon ?? 0) * 1e6)),
      lat: kept.map((i) => Math.round((list[i]?.lat ?? 0) * 1e6)),
    });
  }
  return index;
}

/**
 * Groups trips into patterns and stores each trip's times as offsets from its first departure. Each pattern keeps the
 * shape of its first trip, with the point of the shape at each of its stops; shapes no pattern uses are dropped.
 */
function packDay(trips: BuiltTrip[], shapes: readonly Shape[], rest: Omit<TransitDay, PackedArrays>): TransitDay {
  const patternOf = new Map<string, number>();
  const patternStart: number[] = [0];
  const patternStops: number[] = [];
  const patternShapeOf: number[] = [];
  const withPattern = trips.map((trip) => {
    const key = trip.stops.join(',');
    let pattern = patternOf.get(key);
    if (pattern === undefined) {
      pattern = patternStart.length - 1;
      patternOf.set(key, pattern);
      patternStops.push(...trip.stops);
      patternStart.push(patternStops.length);
      patternShapeOf.push(trip.shape);
    }
    return { trip, pattern, start: trip.departures[0] as number };
  });
  // Trips of a pattern sit together, in the order they leave.
  withPattern.sort((a, b) => a.pattern - b.pattern || a.start - b.start);

  const count = withPattern.length;
  const tripPattern = new Uint32Array(count);
  const tripRoute = new Uint32Array(count);
  const tripHeadsign = new Uint32Array(count);
  const tripStart = new Uint32Array(count);
  const timeStart = new Uint32Array(count);
  const tripIds = withPattern.map(({ trip }) => trip.id);
  const times = new Uint16Array(2 * withPattern.reduce((total, { trip }) => total + trip.stops.length, 0));
  let next = 0;
  withPattern.forEach(({ trip, pattern, start }, index) => {
    tripPattern[index] = pattern;
    tripRoute[index] = trip.route;
    tripHeadsign[index] = trip.headsign;
    tripStart[index] = start;
    timeStart[index] = next;
    for (let i = 0; i < trip.stops.length; i++) {
      times[2 * next] = (trip.arrivals[i] as number) - start;
      times[2 * next + 1] = (trip.departures[i] as number) - start;
      next++;
    }
  });

  // The shapes the patterns use, numbered afresh, and where along its shape each pattern's stops are.
  const used = new Map<number, number>();
  const shapeStart: number[] = [0];
  const shapeLon: number[] = [];
  const shapeLat: number[] = [];
  const patternShape = new Int32Array(patternShapeOf.length).fill(-1);
  const patternCut = new Uint32Array(patternStops.length);
  patternShapeOf.forEach((shape, pattern) => {
    const points = shapes[shape];
    if (!points || points.lon.length < 2) return;
    let own = used.get(shape);
    if (own === undefined) {
      own = shapeStart.length - 1;
      used.set(shape, own);
      shapeLon.push(...points.lon);
      shapeLat.push(...points.lat);
      shapeStart.push(shapeLon.length);
    }
    patternShape[pattern] = own;
    const scale = Math.cos(((points.lat[0] ?? 0) / 1e6) * (Math.PI / 180)) * METRES_PER_DEGREE;
    const first = patternStart[pattern] as number;
    const stops = patternStops.slice(first, patternStart[pattern + 1]);
    const cuts = stopCuts(
      points.lon.map((value) => (value / 1e6) * scale),
      points.lat.map((value) => (value / 1e6) * METRES_PER_DEGREE),
      stops.map((stop) => ((rest.stopLon[stop] as number) / 1e6) * scale),
      stops.map((stop) => ((rest.stopLat[stop] as number) / 1e6) * METRES_PER_DEGREE),
    );
    cuts.forEach((cut, i) => {
      patternCut[first + i] = cut;
    });
  });

  return {
    ...rest,
    patternStart: Uint32Array.from(patternStart),
    patternStops: Uint32Array.from(patternStops),
    tripPattern,
    tripRoute,
    tripHeadsign,
    tripStart,
    timeStart,
    times,
    tripIds,
    shapeStart: Uint32Array.from(shapeStart),
    shapeLon: Int32Array.from(shapeLon),
    shapeLat: Int32Array.from(shapeLat),
    patternShape,
    patternCut,
  };
}

type PackedArrays =
  | 'tripIds'
  | 'patternStart'
  | 'patternStops'
  | 'tripPattern'
  | 'tripRoute'
  | 'tripHeadsign'
  | 'tripStart'
  | 'timeStart'
  | 'times'
  | 'shapeStart'
  | 'shapeLon'
  | 'shapeLat'
  | 'patternShape'
  | 'patternCut';
