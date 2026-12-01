import { useEffect, useRef, useState } from 'react';
import type { Reach } from '../services/ReachCalculator';
import type { ReachRouter } from '../services/ReachClient';
import type { ReachJob } from '../services/reachMessages';

/** Waits for the slider and the pin to settle. */
const DELAY_MS = 250;

export interface ReachProgress {
  done: number;
  total: number;
  /** Since this calculation was asked for. */
  seconds: number;
}

/** The areas for a job, appearing one by one. The last ones stay on the map while new ones are worked out. */
export function useReach(job: ReachJob | null, router: ReachRouter) {
  const [areas, setAreas] = useState<Reach[]>([]);
  const [working, setWorking] = useState<ReachProgress | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const key = job ? JSON.stringify(job) : '';
  const latest = useRef(job);
  latest.current = job;

  useEffect(() => {
    const wanted = latest.current;
    setProblem(null);
    setWorking(null);
    if (!key || !wanted) {
      setAreas([]);
      return;
    }
    const controller = new AbortController();
    let ticker: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(async () => {
      const started = Date.now();
      let done = 0;
      const report = () =>
        setWorking({ done, total: wanted.modes.length, seconds: Math.floor((Date.now() - started) / 1000) });
      report();
      ticker = setInterval(report, 500);
      // Ways no longer asked for leave the map at once.
      setAreas((current) => current.filter((area) => wanted.modes.includes(area.mode)));
      try {
        const result = await router.areas(wanted, controller.signal, (area) => {
          done++;
          report();
          setAreas((current) => [...current.filter((other) => other.mode !== area.mode), area]);
        });
        setAreas(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        setProblem(error instanceof Error ? error.message : String(error));
        setAreas([]);
      } finally {
        clearInterval(ticker);
        if (!controller.signal.aborted) setWorking(null);
      }
    }, DELAY_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearInterval(ticker);
    };
  }, [key, router]);

  return { areas, working, problem };
}
