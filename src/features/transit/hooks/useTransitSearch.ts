import { useEffect, useRef, useState } from 'react';
import type { TransitSearch } from '../services/TransitClient';
import type { TransitAnswer, TransitJob } from '../services/transitMessages';

export interface TransitSearchState<A extends TransitAnswer> {
  answer: A | null;
  /** True while a timetable downloads. */
  loading: boolean;
  problem: string | null;
}

/**
 * The answer to the newest job. One search runs at a time; when it ends, the newest job is taken up, so the map keeps
 * up with a start that is being dragged without queuing up stale searches. The last answer stays until the next.
 */
export function useTransitSearch<A extends TransitAnswer>(
  job: TransitJob | null,
  search: TransitSearch,
): TransitSearchState<A> {
  const [state, setState] = useState<TransitSearchState<A>>({ answer: null, loading: false, problem: null });
  const key = job ? JSON.stringify(job) : '';
  const wanted = useRef(job);
  wanted.current = job;
  const running = useRef<AbortController | null>(null);
  const done = useRef('');

  useEffect(() => {
    if (!key) {
      running.current?.abort();
      running.current = null;
      done.current = '';
      setState({ answer: null, loading: false, problem: null });
      return;
    }
    if (running.current) return;
    const work = async () => {
      for (;;) {
        const next = wanted.current;
        const nextKey = next ? JSON.stringify(next) : '';
        if (!next || nextKey === done.current) break;
        const controller = new AbortController();
        running.current = controller;
        try {
          const answer = (await search.run(next, controller.signal, () =>
            setState((current) => ({ ...current, loading: true })),
          )) as A;
          done.current = nextKey;
          setState({ answer, loading: false, problem: null });
        } catch (error) {
          if (controller.signal.aborted) break;
          done.current = nextKey;
          setState({ answer: null, loading: false, problem: error instanceof Error ? error.message : String(error) });
        } finally {
          if (running.current === controller) running.current = null;
        }
      }
    };
    void work();
  }, [key, search]);

  useEffect(
    () => () => {
      wanted.current = null;
      running.current?.abort();
    },
    [],
  );

  return state;
}
