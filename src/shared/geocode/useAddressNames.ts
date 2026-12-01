import { useEffect, useRef, useState } from 'react';
import type { LatLon } from '../geo/LatLon';
import { formatPoint } from '../url/formatPoint';
import type { Reverser } from './Reverser';
import { siteReverser } from './siteReverser';

/** Wait for a pause, so that a point being dragged is named where it is let go, not all the way along. */
const PAUSE_MS = 600;
/** The most places named on one page: a long path is named for its first points. */
const MAX_NAMED = 25;

/**
 * The street address at each of these points, as they are found: a map of `formatPoint(point)` to the address.
 * Addresses are kept in memory only, never in the page address or storage, and a point with none stays without.
 */
export function useAddressNames(
  points: readonly LatLon[],
  reverser: Pick<Reverser, 'addressAt'> = siteReverser,
): ReadonlyMap<string, string> {
  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  /** Points already asked about, found or not, so that none is asked about twice. */
  const asked = useRef(new Set<string>());
  /** The points on the map now: an answer is kept if its point is still there when it arrives. */
  const present = useRef(new Set<string>());
  const keys = points.map(formatPoint).join(';');

  // biome-ignore lint/correctness/useExhaustiveDependencies: `keys` stands for the points, which are new on every render
  useEffect(() => {
    present.current = new Set(keys ? keys.split(';') : []);
    // What is no longer on the map is forgotten.
    setNames((now) => {
      const kept = [...now].filter(([key]) => present.current.has(key));
      return kept.length === now.size ? now : new Map(kept);
    });
    const wanted = points.filter((point) => !asked.current.has(formatPoint(point)));
    if (wanted.length === 0) return;

    let current = true;
    const timer = setTimeout(async () => {
      for (const point of wanted) {
        if (!current || asked.current.size >= MAX_NAMED) return;
        const key = formatPoint(point);
        asked.current.add(key);
        const address = await reverser.addressAt(point);
        if (address && present.current.has(key)) setNames((now) => new Map(now).set(key, address));
      }
    }, PAUSE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [keys, reverser]);

  return names;
}
