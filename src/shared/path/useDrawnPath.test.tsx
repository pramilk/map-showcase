import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Router } from '../routing/RouteClient';
import type { PlannedLeg } from '../routing/RoutePlanner';
import { GeoPath } from './GeoPath';
import { useDrawnPath } from './useDrawnPath';

const point = (lon: number) => ({ lat: 0, lon: lon / 1000 });

/** Answers each leg with a line that says it came from the router. */
const router = () => {
  const route = vi.fn<Router['route']>(async (points) => [{ line: [...points], metres: 42, seconds: 7 }]);
  return { route };
};

const settle = () => act(() => vi.advanceTimersByTimeAsync(400));

describe('useDrawnPath', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('searches only the legs touching a moved point and keeps the others as drawn', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1), point(2)]);
    const hook = renderHook((props: GeoPath) => useDrawnPath(props, 'walk', fake), { initialProps: path });
    await settle();
    expect(fake.route).toHaveBeenCalledTimes(2);
    const secondLeg = hook.result.current.legs[1];
    expect(secondLeg?.metres).toBe(42);

    hook.rerender(path.moveTo(0, point(-1)));
    // Before the search returns, the untouched leg is still the routed one.
    expect(hook.result.current.legs[1]).toBe(secondLeg);
    await settle();
    expect(fake.route).toHaveBeenCalledTimes(3);
    expect(hook.result.current.legs[0]?.metres).toBe(42);
  });

  it('keeps the old road route drawn, not a straight line, until the new one is found', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1), point(2)]);
    const hook = renderHook((props: GeoPath) => useDrawnPath(props, 'walk', fake), { initialProps: path });
    await settle();
    const oldFirst = hook.result.current.lines[0];
    expect(oldFirst).toEqual([point(0), point(1)]);

    hook.rerender(path.moveTo(0, point(-1)));
    // The old route is what is drawn, and measured, for the leg being searched again.
    expect(hook.result.current.lines[0]).toBe(oldFirst);
    expect(hook.result.current.legs[0]?.seconds).toBe(7);
    hook.rerender(path.moveTo(0, point(-2)));
    expect(hook.result.current.lines[0]).toBe(oldFirst);

    await settle();
    expect(hook.result.current.lines[0]).toEqual([point(-2), point(1)]);
  });

  it('draws nothing for a leg that has never been found, and straight lines only in the straight mode', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1)]);
    const hook = renderHook(({ choice }) => useDrawnPath(path, choice, fake), {
      initialProps: { choice: 'walk' as 'walk' | 'line' },
    });
    // Not found yet: measured as a straight line, but not drawn.
    expect(hook.result.current.legs[0]?.seconds).toBeNull();
    expect(hook.result.current.lines[0]).toEqual([]);
    await settle();
    expect(hook.result.current.lines[0]).toEqual([point(0), point(1)]);

    // Straight mode: drawn straight, along the great circle, and never searched.
    hook.rerender({ choice: 'line' });
    expect(hook.result.current.lines[0]?.length).toBeGreaterThan(10);
    expect(fake.route).toHaveBeenCalledTimes(1);
  });

  it('keeps updating the route while a point is dragged, without waiting for it to stop', async () => {
    // Each search takes a while, and is answered by hand.
    const answers: ((legs: { metres: number; seconds: number }[]) => void)[] = [];
    const slow = {
      route: vi.fn<Router['route']>(
        (points) =>
          new Promise<PlannedLeg[]>((resolve) => {
            answers.push((legs) => resolve(legs.map((leg) => ({ ...leg, line: [...points] }))));
          }),
      ),
    };
    const start = new GeoPath([point(0), point(10)]);
    const hook = renderHook((props: GeoPath) => useDrawnPath(props, 'walk', slow), { initialProps: start });
    await act(() => vi.advanceTimersByTimeAsync(100));
    await act(async () => answers.shift()?.([{ metres: 1, seconds: 1 }]));

    // The point is moved again and again, each position before the search for the last has returned.
    hook.rerender(start.moveTo(1, point(11)));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(slow.route).toHaveBeenCalledTimes(2);
    hook.rerender(start.moveTo(1, point(12)));
    hook.rerender(start.moveTo(1, point(13)));
    // The search under way finishes, and the next is for where the point is now: not for 12, and not after a pause.
    await act(async () => answers.shift()?.([{ metres: 1, seconds: 1 }]));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(slow.route).toHaveBeenCalledTimes(3);
    expect(slow.route.mock.calls[2]?.[0]).toEqual([point(0), point(13)]);
    await act(async () => answers.shift()?.([{ metres: 1, seconds: 1 }]));
    expect(hook.result.current.lines[0]).toEqual([point(0), point(13)]);
  });

  it('does not search straight lines, and reports a failure', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1)]);
    renderHook(() => useDrawnPath(path, 'line', fake));
    await settle();
    expect(fake.route).not.toHaveBeenCalled();

    const broken: Router = { route: () => Promise.reject(new Error('No way.')) };
    const hook = renderHook(() => useDrawnPath(path, 'drive', broken));
    await settle();
    expect(hook.result.current.problem).toBe('No way.');
    expect(hook.result.current.searching).toBeNull();
    // With no route to be had, the straight line is drawn, since nothing else could be.
    expect(hook.result.current.lines[0]?.length).toBeGreaterThan(10);
  });

  it('says when points are too far apart, and draws them straight', () => {
    const far = new GeoPath([point(0), point(2000)]);
    const hook = renderHook(() => useDrawnPath(far, 'walk', router()));
    expect(hook.result.current.problem).toContain('too far apart');
    expect(hook.result.current.lines[0]?.length).toBeGreaterThan(10);
  });

  it('starts again for a new way of travelling, without drawing the last way as if it were this', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1)]);
    const mode = renderHook(({ choice }) => useDrawnPath(path, choice, fake), {
      initialProps: { choice: 'walk' as 'walk' | 'drive' },
    });
    await settle();
    mode.rerender({ choice: 'drive' });
    expect(mode.result.current.lines[0]).toEqual([]);
    await settle();
    expect(mode.result.current.lines[0]).toEqual([point(0), point(1)]);
    expect(fake.route).toHaveBeenCalledTimes(2);
  });
});
