import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseUnit } from '../../../shared/settings/testing/chooseUnit';
import { DistanceWorkspace } from './DistanceWorkspace';

/** A fake map, in place of MapLibre, which needs WebGL: it records popups and hands out the route's hover. */
const map = vi.hoisted(() => ({
  over: null as ((point: { lat: number; lon: number } | null) => void) | null,
  popups: [] as unknown[],
}));

vi.mock('../../../shared/map/MapCanvas', async () => {
  const { useEffect } = await import('react');
  return {
    MapCanvas: ({ onSurface }: { onSurface?: (surface: unknown) => void }) => {
      useEffect(() => {
        const unsubscribe = () => undefined;
        onSurface?.({
          setOverlay: () => undefined,
          setPopup: (popup: unknown) => map.popups.push(popup),
          onPointerOver: (_layer: string, listener: typeof map.over) => {
            map.over = listener;
            return unsubscribe;
          },
          onPointerMove: () => unsubscribe,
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

const add = (value: string) => {
  fireEvent.change(screen.getByLabelText('Latitude, longitude'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

const total = () => document.querySelector('strong')?.textContent;

describe('DistanceWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('adds, measures, converts and removes points', async () => {
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    add('0, 0');
    add('0, 1');
    expect(total()).toBe('69.17 mi');

    // Chosen under Settings; the tool follows at once and the address does not change.
    act(() => chooseUnit('km'));
    expect(total()).toBe('111.32 km');
    await waitFor(() => expect(window.location.hash).toBe('#p=0.00000,0.00000;0.00000,1.00000'));

    fireEvent.click(screen.getByRole('button', { name: 'Remove point 2' }));
    expect(total()).toBe('0.000 km');

    fireEvent.click(screen.getByRole('button', { name: 'Clear all points' }));
    await waitFor(() => expect(window.location.hash).toBe(''));
  });

  it('gives the height of the place pointed at on the route, once it is read', async () => {
    window.history.replaceState(null, '', '/#p=0,0;0,1&mode=line');
    const asked: unknown[] = [];
    const source = {
      elevations: async () => [],
      elevationAt: async (point: unknown) => {
        asked.push(point);
        return 152.4;
      },
    };
    render(<DistanceWorkspace source={source}>Heading</DistanceWorkspace>);
    await waitFor(() => expect(map.over).not.toBeNull());
    // Nothing is asked before the route is pointed at.
    expect(asked).toEqual([]);
    act(() => map.over?.({ lat: 0, lon: 0.5 }));
    await waitFor(() => {
      const last = map.popups.at(-1) as { rows: [string, string][] } | null;
      expect(last?.rows).toContainEqual(['Height', '500 ft']);
    });
    // The popup opened before the height came, with the distance in it.
    const first = map.popups.find((popup) => popup !== null) as { rows: [string, string][] };
    expect(first.rows.some(([label]) => label === 'Height')).toBe(false);
  });

  it('explains bad input and reads points from the address', () => {
    window.history.replaceState(null, '', '/#p=1,2');
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    expect(screen.getByText('1.00000, 2.00000', { exact: false })).toBeTruthy();
    add('nowhere');
    expect(screen.getByRole('alert').textContent).toContain('decimal degrees');
  });
});
