import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Router } from '../routing/RouteClient';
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
    expect(hook.result.current.legs[0]?.seconds).toBeNull();
    await settle();
    expect(fake.route).toHaveBeenCalledTimes(3);
    expect(hook.result.current.legs[0]?.metres).toBe(42);
  });

  it('keeps the old route to show beneath the straight line until the new route arrives', async () => {
    const fake = router();
    const path = new GeoPath([point(0), point(1), point(2)]);
    const hook = renderHook((props: GeoPath) => useDrawnPath(props, 'walk', fake), { initialProps: path });
    await settle();
    expect(hook.result.current.replaced).toEqual([]);
    const oldFirst = hook.result.current.legs[0]?.line;

    // Dragging: the moved leg is straight at once, and again as the pointer moves on, while the old route is kept.
    hook.rerender(path.moveTo(0, point(-1)));
    expect(hook.result.current.legs[0]?.seconds).toBeNull();
    expect(hook.result.current.replaced).toEqual([oldFirst]);
    hook.rerender(path.moveTo(0, point(-2)));
    expect(hook.result.current.replaced).toEqual([oldFirst]);

    await settle();
    expect(hook.result.current.legs[0]?.seconds).toBe(7);
    expect(hook.result.current.replaced).toEqual([]);
  });

  it('shows no old route when there is none to replace, or the new one cannot be found', async () => {
    const path = new GeoPath([point(0), point(1)]);
    const broken: Router = { route: () => Promise.reject(new Error('No way.')) };
    const hook = renderHook((props: GeoPath) => useDrawnPath(props, 'drive', broken), { initialProps: path });
    await settle();
    hook.rerender(path.moveTo(0, point(-1)));
    await settle();
    expect(hook.result.current.problem).toBe('No way.');
    expect(hook.result.current.replaced).toEqual([]);

    // A new way of travelling does not show the last one's routes as if they were being replaced.
    const fake = router();
    const mode = renderHook(({ choice }) => useDrawnPath(path, choice, fake), {
      initialProps: { choice: 'walk' as 'walk' | 'drive' },
    });
    await settle();
    mode.rerender({ choice: 'drive' });
    expect(mode.result.current.replaced).toEqual([]);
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
  });

  it('says when points are too far apart', () => {
    const far = new GeoPath([point(0), point(2000)]);
    const hook = renderHook(() => useDrawnPath(far, 'walk', router()));
    expect(hook.result.current.problem).toContain('too far apart');
  });
});
