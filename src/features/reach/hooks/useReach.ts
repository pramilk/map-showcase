import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reach } from '../services/ReachCalculator';
import type { ReachRouter } from '../services/ReachClient';
import type { ReachJob } from '../services/reachMessages';

/** A calculation older than this is given up when something newer is asked for. */
const SUPERSEDE_AFTER_MS = 1500;
/** Quicker work than this shows no progress bar, which would only flicker while dragging. */
const PROGRESS_AFTER_MS = 400;

export interface ReachProgress {
  done: number;
  total: number;
  /** Since this calculation began. */
  seconds: number;
}

/**
 * The areas for a job. One calculation runs at a time and, when it finishes, the newest job is taken up, so the areas
 * keep following a pin or slider that is still moving. The last ones stay on the map until new ones arrive.
 */
export function useReach(job: ReachJob | null, router: ReachRouter) {
  const [areas, setAreas] = useState<Reach[]>([]);
  const [working, setWorking] = useState<ReachProgress | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const key = job ? JSON.stringify(job) : '';
  const wanted = useRef(job);
  wanted.current = job;
  const running = useRef<{ controller: AbortController; since: number } | null>(null);
  /** The job last calculated, successfully or not. */
  const done = useRef('');

  const run = useCallback(async () => {
    if (running.current) return;
    for (;;) {
      const next = wanted.current;
      const nextKey = next ? JSON.stringify(next) : '';
      if (!next || nextKey === done.current) break;
      const task = { controller: new AbortController(), since: Date.now() };
      running.current = task;
      let ready = 0;
      const report = () => {
        if (Date.now() - task.since < PROGRESS_AFTER_MS) return;
        setWorking({ done: ready, total: next.modes.length, seconds: Math.floor((Date.now() - task.since) / 1000) });
      };
      const ticker = setInterval(report, PROGRESS_AFTER_MS);
      // Ways no longer asked for leave the map at once.
      setAreas((current) => current.filter((area) => next.modes.includes(area.mode)));
      try {
        const result = await router.areas(next, task.controller.signal, (area) => {
          ready++;
          report();
          setAreas((current) => [...current.filter((other) => other.mode !== area.mode), area]);
        });
        done.current = nextKey;
        setAreas(result);
        setProblem(null);
      } catch (error) {
        // Given up for a newer job, which the loop takes up next.
        if (!task.controller.signal.aborted) {
          done.current = nextKey;
          setProblem(error instanceof Error ? error.message : String(error));
          setAreas([]);
        }
      } finally {
        clearInterval(ticker);
        running.current = null;
        setWorking(null);
      }
    }
  }, [router]);

  useEffect(() => {
    const task = running.current;
    if (!key) {
      task?.controller.abort();
      done.current = '';
      setAreas([]);
      setProblem(null);
      return;
    }
    if (task && Date.now() - task.since > SUPERSEDE_AFTER_MS) task.controller.abort();
    void run();
  }, [key, run]);

  useEffect(
    () => () => {
      wanted.current = null;
      running.current?.controller.abort();
    },
    [],
  );

  return { areas, working, problem };
}
