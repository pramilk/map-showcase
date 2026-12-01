import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Reach } from '../services/ReachCalculator';
import type { ReachRouter } from '../services/ReachClient';
import type { ReachJob } from '../services/reachMessages';
import { useReach } from './useReach';

const job = (minutes: number): ReachJob => ({ origin: { lat: 0, lon: 0 }, minutes, modes: ['walk'] });
const area = (squareMetres: number) => ({ mode: 'walk', squareMetres }) as Reach;

/** A router whose answers are released by hand. */
function heldRouter() {
  const asked: { minutes: number; signal: AbortSignal; answer: () => Promise<void> }[] = [];
  const router: ReachRouter = {
    areas: (next, signal) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
        asked.push({ minutes: next.minutes, signal, answer: () => act(async () => resolve([area(next.minutes)])) });
      }),
  };
  return { asked, router };
}

const start = (router: ReachRouter) =>
  renderHook(({ minutes }) => useReach(job(minutes), router), { initialProps: { minutes: 1 } });

describe('useReach', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('finishes what it is doing, then takes up only the newest job', async () => {
    const { asked, router } = heldRouter();
    const view = start(router);
    view.rerender({ minutes: 2 });
    view.rerender({ minutes: 3 });
    expect(asked.map((each) => each.minutes)).toEqual([1]);
    await asked[0]?.answer();
    expect(view.result.current.areas).toEqual([area(1)]);
    expect(asked.map((each) => each.minutes)).toEqual([1, 3]);
    await asked[1]?.answer();
    expect(view.result.current.areas).toEqual([area(3)]);
    expect(asked).toHaveLength(2);
  });

  it('gives up a slow calculation for a newer one', async () => {
    vi.useFakeTimers();
    const { asked, router } = heldRouter();
    const view = start(router);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(view.result.current.working?.seconds).toBe(2);
    await act(async () => view.rerender({ minutes: 2 }));
    expect(asked[0]?.signal.aborted).toBe(true);
    expect(asked.map((each) => each.minutes)).toEqual([1, 2]);
    expect(view.result.current.problem).toBeNull();
  });
});
