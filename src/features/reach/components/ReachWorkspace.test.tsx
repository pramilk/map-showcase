import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatArea } from '../../../shared/path/formatArea';
import type { Reach } from '../services/ReachCalculator';
import type { ReachRouter } from '../services/ReachClient';
import { ReachWorkspace } from './ReachWorkspace';
import { reachOverlay } from './reachOverlay';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const area = (mode: Reach['mode'], squareMetres: number): Reach => ({
  mode,
  squareMetres,
  shape: { type: 'MultiPolygon', coordinates: [] },
});
const areas = vi.fn<ReachRouter['areas']>(async (job, _signal, onArea) => {
  const made = job.modes.map((mode) => area(mode, 2_589_988));
  for (const each of made) onArea(each);
  return made;
});
const settle = () => act(() => vi.advanceTimersByTimeAsync(600));

describe('ReachWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/travel-time-areas/');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    areas.mockClear();
  });

  it('calculates once a start is chosen, and follows the time and ways of travelling', async () => {
    render(<ReachWorkspace router={{ areas }}>heading</ReachWorkspace>);
    await settle();
    expect(areas).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Pike Place/ }));
    await settle();
    expect(screen.getAllByText('1.00 sq mi')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText('Travel time in minutes'), { target: { value: '25' } });
    // All three start ticked.
    fireEvent.click(screen.getByRole('checkbox', { name: /Bike/ }));
    await settle();
    expect(areas.mock.lastCall?.[0]).toMatchObject({ minutes: 25, modes: ['walk', 'drive'] });
    expect(window.location.hash).toContain('t=25&by=walk,drive');
    // The last way stays on.
    fireEvent.click(screen.getByRole('checkbox', { name: /Drive/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Walk/ }));
    await settle();
    expect(areas.mock.lastCall?.[0].modes).toEqual(['walk']);
  });

  it('says why an area could not be made', async () => {
    window.history.replaceState(null, '', '#from=47.60000,-122.30000');
    const failing = vi.fn(async () => Promise.reject(new Error('Move it closer to a road.')));
    render(<ReachWorkspace router={{ areas: failing }}>heading</ReachWorkspace>);
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('Move it closer to a road.');
  });

  it('draws larger areas underneath, and writes areas in the chosen units', () => {
    const overlay = reachOverlay({ lat: 1, lon: 2 }, [area('walk', 1), area('drive', 9)]);
    expect(overlay.data.features.map((feature) => feature.properties?.['mode'] ?? 'pin')).toEqual([
      'drive',
      'walk',
      'pin',
    ]);
    expect(reachOverlay(null, []).data.features).toEqual([]);
    expect(formatArea(250_000_000, 'km')).toBe('250 sq km');
    expect(formatArea(25_000_000, 'km')).toBe('25.0 sq km');
  });
});
