// A route's timetable for the day: for each way it runs, its stops in order and every trip's departure from each.
//
// A route often has variants, such as trips that turn back early. Each direction shows its most common stop list, and
// the trips that run all of it; that is what a printed timetable shows too.

import type { Stop } from './journeys';
import type { TransitDay, VehicleKind } from './transitDay';

export interface RouteInfo {
  name: string;
  description: string;
  vehicle: VehicleKind;
  color: string;
  textColor: string;
  agency: string;
}

export interface Direction {
  /** Where it goes, as on the front of the vehicle. */
  headsign: string;
  stops: Stop[];
  /** One row per trip, in the order they leave: the departure from each stop, in seconds after midnight. */
  trips: number[][];
  /** The way it goes, as [lon, lat]: along its shape, or from stop to stop where the feed gives none. */
  path: [number, number][];
  /** Trips of other stop lists in this direction, left out of the table. */
  variants: number;
}

export interface RouteTimetable {
  route: RouteInfo;
  directions: Direction[];
}

/** A vehicle more than this far from the stretch between two stops is not on this way of the route. */
const OFF_ROUTE_METRES = 400;

/**
 * Where a place is along a stop list: between stop `after` and the next, `share` of the way there; or null when it is
 * nowhere near. Stops are joined by straight lines, which is close enough to say between which two it is.
 */
export function placeAlong(
  stops: readonly { lat: number; lon: number }[],
  lat: number,
  lon: number,
): { after: number; share: number } | null {
  const scale = Math.cos((lat * Math.PI) / 180) * 111_320;
  const x = (stop: { lon: number }) => stop.lon * scale;
  const y = (stop: { lat: number }) => stop.lat * 110_574;
  const px = lon * scale;
  const py = lat * 110_574;
  let best: { after: number; share: number } | null = null;
  let nearest = OFF_ROUTE_METRES;
  for (let i = 0; i + 1 < stops.length; i++) {
    const a = stops[i] as { lat: number; lon: number };
    const b = stops[i + 1] as { lat: number; lon: number };
    const dx = x(b) - x(a);
    const dy = y(b) - y(a);
    const length = dx * dx + dy * dy;
    const share = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - x(a)) * dx + (py - y(a)) * dy) / length));
    const metres = Math.hypot(px - x(a) - share * dx, py - y(a) - share * dy);
    if (metres < nearest) {
      nearest = metres;
      best = { after: i, share };
    }
  }
  return best;
}

/** Where a stop comes in a direction's stop list, or -1; a stop is the same by name and place. */
export function stopIndex(direction: Direction, stop: Stop): number {
  return direction.stops.findIndex(
    (each) => each.name === stop.name && Math.abs(each.lat - stop.lat) < 1e-5 && Math.abs(each.lon - stop.lon) < 1e-5,
  );
}

/**
 * The direction to show for a stop: the busiest that leaves from it, rather than one that only ends there; the
 * busiest of all when the stop is on none of them.
 */
export function directionFrom(timetable: RouteTimetable, stop: Stop): number {
  const { directions } = timetable;
  const leaving = directions.findIndex((each) => {
    const at = stopIndex(each, stop);
    return at >= 0 && at < each.stops.length - 1;
  });
  if (leaving >= 0) return leaving;
  return Math.max(
    0,
    directions.findIndex((each) => stopIndex(each, stop) >= 0),
  );
}

export function routeTimetable(day: TransitDay, route: number): RouteTimetable | null {
  const info = day.routes[route];
  if (!info) return null;
  // Trips by headsign, then by pattern.
  const byHeadsign = new Map<number, Map<number, number[]>>();
  for (let trip = 0; trip < day.tripRoute.length; trip++) {
    if (day.tripRoute[trip] !== route) continue;
    const headsign = day.tripHeadsign[trip] as number;
    const pattern = day.tripPattern[trip] as number;
    let patterns = byHeadsign.get(headsign);
    if (!patterns) {
      patterns = new Map();
      byHeadsign.set(headsign, patterns);
    }
    patterns.set(pattern, [...(patterns.get(pattern) ?? []), trip]);
  }

  const directions: Direction[] = [];
  for (const [headsign, patterns] of byHeadsign) {
    const ranked = [...patterns].sort((a, b) => b[1].length - a[1].length);
    const [main, trips] = ranked[0] as [number, number[]];
    const first = day.patternStart[main] as number;
    const last = day.patternStart[main + 1] as number;
    const stops: Stop[] = [];
    for (let i = first; i < last; i++) {
      const stop = day.patternStops[i] as number;
      stops.push({
        name: day.stopNames[stop] ?? '',
        lat: (day.stopLat[stop] as number) / 1e6,
        lon: (day.stopLon[stop] as number) / 1e6,
      });
    }
    const rows = trips
      .map((trip) => {
        const start = day.tripStart[trip] as number;
        const offset = 2 * (day.timeStart[trip] as number);
        return stops.map((_, i) => start + (day.times[offset + 2 * i + 1] as number));
      })
      .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
    const shape = day.patternShape[main] as number;
    const path: [number, number][] = [];
    if (shape >= 0) {
      for (let i = day.shapeStart[shape] as number; i < (day.shapeStart[shape + 1] as number); i++) {
        path.push([(day.shapeLon[i] as number) / 1e6, (day.shapeLat[i] as number) / 1e6]);
      }
    } else for (const stop of stops) path.push([stop.lon, stop.lat]);
    directions.push({
      headsign: day.headsigns[headsign] ?? '',
      stops,
      path,
      trips: rows,
      variants: ranked.slice(1).reduce((total, [, other]) => total + other.length, 0),
    });
  }
  // The busier direction first; then by name, so the order holds from day to day.
  directions.sort((a, b) => b.trips.length - a.trips.length || a.headsign.localeCompare(b.headsign));
  return {
    route: {
      name: info.name,
      description: info.description,
      vehicle: info.kind,
      color: info.color,
      textColor: info.textColor,
      agency: day.agencies[info.agency]?.name ?? '',
    },
    directions,
  };
}
