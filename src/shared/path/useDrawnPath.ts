import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLon } from '../geo/LatLon';
import type { Router } from '../routing/RouteClient';
import type { GeoPath } from './GeoPath';
import { LegCache } from './LegCache';
import { type DrawnLeg, straightLegs } from './PathGeometry';
import { choiceFits, type TravelChoice } from './travelChoice';

export interface DrawnPath {
  /** What to draw and measure now. A leg still being searched is a straight line. */
  legs: DrawnLeg[];
  /**
   * The road routes that legs being searched had a moment ago, to draw faintly beneath the straight lines until the
   * new routes arrive. Empty when nothing is being replaced, and when no new route can be found.
   */
  replaced: (readonly LatLon[])[];
  /** Set while searching; `seconds` counts up. */
  searching: { done: number; total: number; seconds: number } | null;
  problem: string | null;
}

/** Waits for a dragged point to settle before searching. */
const DELAY_MS = 300;

/**
 * Road routes are found leg by leg and remembered, so moving one point leaves the other legs exactly as they were.
 */
export function useDrawnPath(path: GeoPath, choice: TravelChoice, router: Router): DrawnPath {
  const cache = useRef(new LegCache());
  /** Counts the legs found, so the drawing updates as each arrives. */
  const [found, setFound] = useState(0);
  const [searching, setSearching] = useState<DrawnPath['searching']>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fits = choiceFits(choice, path);

  /** The road route each leg last had, by its place in the path, for as long as the number of points and the way of travelling stay the same. */
  const last = useRef<{ choice: TravelChoice; count: number; legs: (DrawnLeg | undefined)[] }>({
    choice,
    count: 0,
    legs: [],
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `found` says the cache has changed
  const { legs, replacing } = useMemo(() => {
    const before = last.current.choice === choice && last.current.count === path.points.length ? last.current.legs : [];
    const remembered: (DrawnLeg | undefined)[] = [];
    const replacing: (readonly LatLon[])[] = [];
    const drawn = straightLegs(path).map((straight, index) => {
      const [from, to] = [path.points[index], path.points[index + 1]];
      const routed = choice !== 'line' && from && to ? cache.current.get(choice, from, to) : undefined;
      if (routed) {
        remembered[index] = routed;
        return routed;
      }
      // Moved on: the old route stays to be shown until a new one is found.
      const old = choice !== 'line' ? before[index] : undefined;
      remembered[index] = old;
      if (old) replacing.push(old.line);
      return straight;
    });
    last.current = { choice, count: path.points.length, legs: remembered };
    return { legs: drawn, replacing };
  }, [path, choice, found]);

  useEffect(() => {
    setProblem(null);
    setSearching(null);
    if (choice === 'line' || !choiceFits(choice, path)) return;
    const missing = path.points.slice(1).flatMap((to, index) => {
      const from = path.points[index];
      return from && !cache.current.get(choice, from, to) ? [[from, to] as const] : [];
    });
    if (missing.length === 0) return;
    const controller = new AbortController();
    let ticker: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(async () => {
      const started = Date.now();
      let done = 0;
      const report = () =>
        setSearching({ done, total: missing.length, seconds: Math.floor((Date.now() - started) / 1000) });
      report();
      ticker = setInterval(report, 500);
      try {
        for (const [from, to] of missing) {
          const [leg] = await router.route([from, to], choice, controller.signal, () => {});
          if (leg) cache.current.set(choice, from, to, leg);
          done++;
          setFound((count) => count + 1);
        }
      } catch (error) {
        if (!controller.signal.aborted) setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        clearInterval(ticker);
        if (!controller.signal.aborted) setSearching(null);
      }
    }, DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(ticker);
    };
  }, [path, choice, router]);

  return {
    legs,
    // Only while a new route is on its way: not for points too far apart, and not once a search has failed.
    replaced: fits && !problem ? replacing : [],
    searching,
    problem: choice !== 'line' && !fits ? 'These points are too far apart for this way of travelling.' : problem,
  };
}
