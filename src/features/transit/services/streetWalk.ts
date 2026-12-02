// A walk along the streets from one place, on the site's routing graph: the hexagons and stops it reaches within a
// time, and how long each takes. Used when the timetables are built, from every stop, and in the browser, from the
// place a visitor picks.

import { ACCESS_WALK } from '../../../shared/routing/graphFormat';
import { OneToManySearch } from '../../../shared/routing/OneToManySearch';
import { snapToRoad } from '../../../shared/routing/snapToRoad';
import type { TileProvider } from '../../../shared/routing/TileProvider';
import { WALK_METRES_PER_SECOND, walkProfile } from '../../../shared/routing/walkProfile';
import type { Place } from '../domain/ConnectionScan';
import { type HexGrid, hexKey } from '../domain/hexGrid';
import type { PointGrid } from '../domain/walking';

/** Points along each street are looked at this far apart, so no hexagon a street crosses is missed. */
const SAMPLE_METRES = 40;
/**
 * A stop counts as on a street within this distance of it: stops stand at the kerb, but a platform below ground or in
 * the middle of a station can be well away from the nearest path in the graph.
 */
const STOP_REACH_METRES = 80;

export interface StreetWalk {
  /** By hexKey: the seconds to the hexagon. */
  hexes: Map<number, number>;
  /** By stop index: the seconds to the stop. */
  stops: Map<number, number>;
}

/** Walks from `place` along the streets for up to `maxSeconds`; null when there is no street to walk on near it. */
export async function streetWalk(
  place: Place,
  tiles: TileProvider,
  grid: HexGrid,
  stops: PointGrid,
  maxSeconds: number,
  signal?: AbortSignal,
): Promise<StreetWalk | null> {
  const start = await snapToRoad(place, tiles, ACCESS_WALK);
  if (!start) return null;
  const { plane } = grid;
  const hexes = new Map<number, number>();
  const reached = new Map<number, number>();
  const note = (x: number, y: number, seconds: number) => {
    if (seconds > maxSeconds) return;
    const { q, r } = grid.at(x, y);
    const key = hexKey(q, r);
    if (!(seconds >= (hexes.get(key) ?? Number.POSITIVE_INFINITY))) hexes.set(key, Math.round(seconds));
    stops.near(x, y, STOP_REACH_METRES, (stop, metres) => {
      const total = seconds + metres / WALK_METRES_PER_SECOND;
      if (total <= maxSeconds && total < (reached.get(stop) ?? Number.POSITIVE_INFINITY))
        reached.set(stop, Math.round(total));
    });
  };

  // From the place itself to the street it joins.
  note(plane.x(place.lon), plane.y(place.lat), 0);
  await new OneToManySearch(tiles).run(start, [], {
    profile: walkProfile,
    maxSeconds,
    ...(signal && { signal }),
    onEdge: (fromLon, fromLat, toLon, toLat, fromSeconds, toSeconds) => {
      const x0 = plane.x(fromLon);
      const y0 = plane.y(fromLat);
      const x1 = plane.x(toLon);
      const y1 = plane.y(toLat);
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / SAMPLE_METRES));
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        note(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, fromSeconds + (toSeconds - fromSeconds) * f);
      }
    },
  });
  return { hexes, stops: reached };
}
