import { useEffect, useMemo, useState } from 'react';
import type { Router } from '../routing/RouteClient';
import type { GeoPath } from './GeoPath';
import { type DrawnLeg, routedLegs, straightLegs } from './PathGeometry';
import { choiceFits, type TravelChoice } from './travelChoice';

export interface DrawnPath {
  /** What to draw and measure now. While a route is being found this is the straight line. */
  legs: DrawnLeg[];
  /** Set while searching; `seconds` counts up. */
  searching: { done: number; total: number; seconds: number } | null;
  problem: string | null;
}

/** Waits for a dragged point to settle before searching. */
const DELAY_MS = 300;

export function useDrawnPath(path: GeoPath, choice: TravelChoice, router: Router): DrawnPath {
  const straight = useMemo(() => straightLegs(path), [path]);
  const [found, setFound] = useState<{ path: GeoPath; choice: TravelChoice; legs: DrawnLeg[] } | null>(null);
  const [searching, setSearching] = useState<DrawnPath['searching']>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const byRoad = choice !== 'line' && path.points.length > 1;
  const fits = choiceFits(choice, path);

  useEffect(() => {
    setProblem(null);
    setSearching(null);
    if (choice === 'line' || path.points.length < 2 || !choiceFits(choice, path)) return;
    const controller = new AbortController();
    let ticker: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(async () => {
      const started = Date.now();
      let progress = { done: 0, total: path.points.length - 1 };
      const report = () => setSearching({ ...progress, seconds: Math.floor((Date.now() - started) / 1000) });
      report();
      ticker = setInterval(report, 500);
      try {
        const legs = await router.route(path.points, choice, controller.signal, (done, total) => {
          progress = { done, total };
          report();
        });
        setFound({ path, choice, legs: routedLegs(legs) });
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

  const current = byRoad && found?.path === path && found.choice === choice ? found.legs : straight;
  return {
    legs: current,
    searching,
    problem: byRoad && !fits ? 'These points are too far apart for this way of travelling.' : problem,
  };
}
