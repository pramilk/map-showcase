import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLon } from '../geo/LatLon';
import type { Router } from '../routing/RouteClient';
import { paceOf, useTravelSpeeds } from '../settings/speedPreference';
import type { GeoPath } from './GeoPath';
import { LegCache } from './LegCache';
import { type DrawnLeg, straightLegs } from './PathGeometry';
import { choiceFits, type TravelChoice } from './travelChoice';

export interface DrawnPath {
  /**
   * What to measure and describe now. A leg whose road route is being searched keeps the one it last had; if it never
   * had one, it is a straight line.
   */
  legs: DrawnLeg[];
  /**
   * What to draw, one line for each leg. In a road mode a leg being searched is drawn as its last road route, or not
   * at all if it has none, and never as a straight line; the straight mode draws straight lines.
   */
  lines: (readonly LatLon[])[];
  /** Set while searching; `seconds` counts up. */
  searching: { done: number; total: number; seconds: number } | null;
  problem: string | null;
}

/** Waits a moment before the first search, so that a click that is not the start of a drag is not searched for twice. */
const START_DELAY_MS = 60;

/**
 * Road routes are found leg by leg and remembered, so moving one point leaves the other legs exactly as they were.
 * While a point is dragged one search runs at a time, and each time it finishes it takes up where the point is now, so
 * the route follows the pointer; the line drawn stays where the route last was until the new one is found.
 */
export function useDrawnPath(path: GeoPath, choice: TravelChoice, router: Router): DrawnPath {
  const cache = useRef(new LegCache());
  /** Counts the legs found, so the drawing updates as each arrives. */
  const [found, setFound] = useState(0);
  const [searching, setSearching] = useState<DrawnPath['searching']>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fits = choiceFits(choice, path);
  // Routes are found at the usual speeds; their times are told at the speed chosen under Settings.
  const pace = paceOf(choice, useTravelSpeeds());
  /** Where the road routes can be drawn: not for points too far apart, nor once a search has failed. */
  const road = choice !== 'line' && fits && !problem;

  /** The road route each leg last had, by its place in the path, while the number of points and the way stay the same. */
  const last = useRef<{ choice: TravelChoice; count: number; legs: (DrawnLeg | undefined)[] }>({
    choice,
    count: 0,
    legs: [],
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `found` says the cache has changed
  const { legs, lines } = useMemo(() => {
    const timed = (leg: DrawnLeg): DrawnLeg =>
      pace === 1 || leg.seconds === null ? leg : { ...leg, seconds: leg.seconds * pace };
    const before = last.current.choice === choice && last.current.count === path.points.length ? last.current.legs : [];
    const remembered: (DrawnLeg | undefined)[] = [];
    const drawn: DrawnLeg[] = [];
    const drawnLines: (readonly LatLon[])[] = [];
    for (const [index, straight] of straightLegs(path).entries()) {
      const [from, to] = [path.points[index], path.points[index + 1]];
      const routed = choice !== 'line' && from && to ? cache.current.get(choice, from, to) : undefined;
      if (routed && road) {
        remembered[index] = routed;
        drawn.push(timed(routed));
        drawnLines.push(routed.line);
      } else if (road) {
        // Still being found: what it was stays, and a leg that was never found is not drawn.
        const old = before[index];
        remembered[index] = old;
        drawn.push(old ? timed(old) : straight);
        drawnLines.push(old ? old.line : []);
      } else {
        drawn.push(straight);
        drawnLines.push(straight.line);
      }
    }
    last.current = { choice, count: path.points.length, legs: remembered };
    return { legs: drawn, lines: drawnLines };
  }, [path, choice, road, found, pace]);

  const latest = useRef({ path, choice });
  latest.current = { path, choice };
  /** The search that is running, if one is. */
  const running = useRef<{ choice: TravelChoice; controller: AbortController } | null>(null);

  useEffect(
    () => () => {
      running.current?.controller.abort();
    },
    [],
  );

  useEffect(() => {
    setProblem(null);
    const current = running.current;
    if (current && current.choice !== choice) {
      current.controller.abort();
      running.current = null;
    }
    if (choice === 'line' || !choiceFits(choice, path)) {
      setSearching(null);
      return;
    }
    // A search that is running goes on to this path when it has done the one it is on.
    if (running.current && !running.current.controller.signal.aborted) return;

    const mine = { choice, controller: new AbortController() };
    running.current = mine;
    const { signal } = mine.controller;

    const search = async () => {
      let ticker: ReturnType<typeof setInterval> | undefined;
      const started = Date.now();
      try {
        for (;;) {
          const now = latest.current;
          if (signal.aborted || now.choice !== mine.choice || !choiceFits(now.choice, now.path)) return;
          const missing = now.path.points.slice(1).flatMap((to, index) => {
            const from = now.path.points[index];
            return from && !cache.current.get(now.choice, from, to) ? [[from, to] as const] : [];
          });
          if (missing.length === 0) return;
          let done = 0;
          const report = () =>
            setSearching({ done, total: missing.length, seconds: Math.floor((Date.now() - started) / 1000) });
          report();
          clearInterval(ticker);
          ticker = setInterval(report, 500);
          for (const [from, to] of missing) {
            const [leg] = await router.route([from, to], now.choice, signal, () => {});
            if (leg) cache.current.set(now.choice, from, to, leg);
            done++;
            setFound((count) => count + 1);
            // A point has been moved meanwhile: go for where it is now, not on through what was wanted.
            if (latest.current.path !== now.path) break;
          }
        }
      } catch (error) {
        if (!signal.aborted) setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        clearInterval(ticker);
        if (running.current === mine) running.current = null;
        if (!signal.aborted) setSearching(null);
      }
    };
    setTimeout(() => {
      if (!signal.aborted) void search();
      else if (running.current === mine) running.current = null;
    }, START_DELAY_MS);
  }, [path, choice, router]);

  return {
    legs,
    lines,
    searching,
    problem: choice !== 'line' && !fits ? 'These points are too far apart for this way of travelling.' : problem,
  };
}
