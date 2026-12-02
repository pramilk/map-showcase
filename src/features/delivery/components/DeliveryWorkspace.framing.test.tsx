import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDialog } from '../../../shared/components/testing/fakeDialog';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapSurface } from '../../../shared/map/MapSurface';
import type { DeliveryJob, DeliveryPlan } from '../domain/DeliveryPlan';
import { DeliveryWorkspace } from './DeliveryWorkspace';

/** What the page asks of the map, recorded, and the ways the visitor's hands reach it, kept to be used by the test. */
const map = vi.hoisted(() => ({
  showAll: [] as unknown[],
  drag: null as null | ((pin: number, point: { lat: number; lon: number }) => void),
  click: null as null | ((point: { lat: number; lon: number }) => void),
}));

vi.mock('../../../shared/map/MapCanvas', () => ({
  MapCanvas: ({ onSurface }: { onSurface?: (surface: MapSurface) => void }) => {
    useEffect(() => {
      const unsubscribe = () => undefined;
      onSurface?.({
        controlSlot: document.createElement('div'),
        setBasemap: () => undefined,
        setScaleUnit: () => undefined,
        setOverlay: () => undefined,
        fitTo: () => undefined,
        showAll: (points: readonly LatLon[]) => map.showAll.push(points),
        setCamera: () => undefined,
        onPointerOver: () => unsubscribe,
        onFeatureClick: () => unsubscribe,
        setPopup: () => undefined,
        bounds: () => ({ north: 1, south: 0, east: 1, west: 0 }),
        onCamera: () => unsubscribe,
        onDrag: (_layer: string, listener: typeof map.drag) => {
          map.drag = listener;
          return unsubscribe;
        },
        onClick: (listener: typeof map.click) => {
          map.click = listener;
          return unsubscribe;
        },
        onError: () => unsubscribe,
        destroy: () => undefined,
      } as unknown as MapSurface);
    }, [onSurface]);
    return null;
  },
}));

const plan = (job: DeliveryJob): DeliveryPlan => ({
  visits: job.stops.map((_, stop) => ({
    stop,
    arrive: 9 * 3600 + 60 * (stop + 1),
    depart: 0,
    waitSeconds: 0,
    lateSeconds: 0,
    driveSeconds: 60,
    metres: 500,
  })),
  totals: {
    finish: 10 * 3600,
    driveSeconds: 600,
    metres: 5000,
    lateSeconds: 0,
    lateStops: 0,
    priorityArrival: 0,
    missingLegs: 0,
  },
  legs: [],
  broken: [],
  leftOut: [],
});

const router = () => ({
  plan: vi.fn(async (job: DeliveryJob) => plan(job)),
  costs: vi.fn(async () => ({ rules: null, priority: null })),
});

const settle = () => act(() => vi.advanceTimersByTimeAsync(1000));

describe('DeliveryWorkspace and the camera', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fakeDialog();
    map.showAll = [];
    map.drag = null;
    map.click = null;
    window.history.replaceState(null, '', '/delivery-route-optimizer/');
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it('brings new places into view, but does not move the map under a pin that is being dragged or clicked', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await settle();
    fireEvent.change(screen.getByLabelText('Type or paste places'), {
      target: { value: '47.6, -122.3\n47.61, -122.31\n47.62, -122.32' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^(Add|Set start)$/ }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Find the best order' }));
    await settle();
    // Typed places are brought into view.
    expect(map.showAll.length).toBeGreaterThan(0);
    const framed = map.showAll.length;

    // The visitor drags a pin, a little at a time, and the plan for each place arrives behind them.
    for (const lon of [-122.31, -122.305, -122.3, -122.295]) {
      act(() => map.drag?.(0, { lat: 47.6, lon }));
      await settle();
    }
    // And clicks the map to add a stop.
    act(() => map.click?.({ lat: 47.63, lon: -122.33 }));
    await settle();
    expect(map.showAll.length).toBe(framed);
  });
});
