import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseUnit } from '../../../shared/settings/testing/chooseUnit';
import type { ElevationSource } from '../../../shared/terrain/ElevationSource';
import { ElevationWorkspace } from './ElevationWorkspace';

/** What the page asked of the map: its style, and a fake map that records popups and hands out the pointer. */
const map = vi.hoisted(() => ({
  basemap: '',
  move: null as ((point: { lat: number; lon: number } | null, zoom: number) => void) | null,
  popups: [] as unknown[],
}));

vi.mock('../../../shared/map/MapCanvas', async () => {
  const { useEffect } = await import('react');
  return {
    MapCanvas: ({ basemap, onSurface }: { basemap: string; onSurface?: (surface: unknown) => void }) => {
      map.basemap = basemap;
      useEffect(() => {
        const unsubscribe = () => undefined;
        onSurface?.({
          setOverlay: () => undefined,
          setPopup: (popup: unknown) => map.popups.push(popup),
          onPointerOver: () => unsubscribe,
          onPointerMove: (listener: typeof map.move) => {
            map.move = listener;
            return unsubscribe;
          },
          onCamera: () => unsubscribe,
          onDrag: () => unsubscribe,
          onClick: () => unsubscribe,
          showAll: () => undefined,
          fitTo: () => undefined,
          setCamera: () => undefined,
        });
      }, [onSurface]);
      return null;
    },
  };
});

/** Rises 1 m per sample; any single place is 1,234 m high. */
const rising: ElevationSource = {
  elevations: async (points) => points.map((_, index) => index),
  elevationAt: async () => 1234,
};

describe('ElevationWorkspace', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
    chooseUnit('km');
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('shows climb, descent, a chart and a table for a path', async () => {
    window.history.replaceState(null, '', '/#p=0,0;0,1&mode=line');
    render(<ElevationWorkspace source={rising}>Heading</ElevationWorkspace>);
    const chart = await screen.findByRole('img', { name: /Elevation profile/ });
    expect(chart.getAttribute('aria-label')).toContain('199 m');
    expect(screen.getByText('Climb').nextSibling?.textContent).toBe('198 m');
    expect(screen.getAllByRole('row')).toHaveLength(12);

    fireEvent.pointerMove(chart, { clientX: 0 });
    fireEvent.pointerLeave(chart);
    expect(screen.getByText('Elevation along the path')).toBeTruthy();
  });

  it('gives the height of a single point', async () => {
    window.history.replaceState(null, '', '/#p=0,0');
    render(<ElevationWorkspace source={rising}>Heading</ElevationWorkspace>);
    await waitFor(() => expect(screen.getByText('Elevation').nextSibling?.textContent).toBe('0 m'));
  });

  it('opens on the terrain map and gives the height of the place under the pointer', async () => {
    render(<ElevationWorkspace source={rising}>Heading</ElevationWorkspace>);
    await waitFor(() => expect(map.move).not.toBeNull());
    expect(map.basemap).toBe('terrain');
    map.popups.length = 0;
    map.move?.({ lat: 46.85, lon: -121.76 }, 10);
    await waitFor(() =>
      expect(map.popups.at(-1)).toEqual({
        title: 'Elevation',
        rows: [['Height', '1,234 m']],
        point: { lat: 46.85, lon: -121.76 },
      }),
    );
    map.move?.(null, 10);
    expect(map.popups.at(-1)).toBeNull();
  });

  it('says so when the terrain cannot load', async () => {
    window.history.replaceState(null, '', '/#p=0,0');
    const broken: ElevationSource = {
      elevations: () => Promise.reject(new Error('offline')),
      elevationAt: () => Promise.reject(new Error('offline')),
    };
    render(<ElevationWorkspace source={broken}>Heading</ElevationWorkspace>);
    expect((await screen.findByRole('alert')).textContent).toContain('could not load');
  });
});
