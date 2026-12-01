import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShapeMaker } from '../services/browserEclipseShapes';
import { EclipseWorkspace } from './EclipseWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const settle = () => act(() => vi.advanceTimersByTimeAsync(500));

describe('EclipseWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    window.history.replaceState(null, '', '/eclipse-map/');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('opens on the next eclipse, and says what a place sees of a chosen one', async () => {
    const shapes = vi.fn<ShapeMaker>(async () => []);
    render(<EclipseWorkspace shapes={shapes}>heading</EclipseWorkspace>);
    await settle();
    expect(shapes.mock.lastCall?.[0]).toMatchObject({ type: 'solar', eclipse: { id: '2026-02-17' } });
    fireEvent.click(screen.getByRole('button', { name: /12 August 2026/ }));
    fireEvent.change(screen.getByLabelText('City or latitude, longitude'), { target: { value: 'Madrid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await settle();
    expect(screen.getByRole('status').textContent).toMatch(/of the sun covered/);
    expect(window.location.hash).toContain('e=2026-08-12&from=40.42000,-3.70000');
    fireEvent.click(screen.getByRole('radio', { name: 'Of the moon' }));
    await settle();
    expect(shapes.mock.lastCall?.[0].type).toBe('lunar');
  });

  it('plays the eclipse: the shadow of each moment in turn, from three hours before the greatest eclipse', async () => {
    const shapes = vi.fn<ShapeMaker>(async () => []);
    render(<EclipseWorkspace shapes={shapes}>heading</EclipseWorkspace>);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /12 August 2026/ }));
    await settle();
    expect(screen.getByText('Whole eclipse')).toBeTruthy();

    const peak = Date.parse('2026-08-12T17:46:00Z');
    fireEvent.click(screen.getByRole('button', { name: 'Play the eclipse' }));
    // Each step waits for the shadow before it, and each render has its own turn.
    for (let step = 0; step < 4; step++) await act(() => vi.advanceTimersByTimeAsync(150));
    const asked = shapes.mock.calls.map(([job]) => job).filter((job) => job.type === 'shadow');
    // It starts three hours before and moves on five minutes at a time, each after the one before is drawn.
    expect(asked[0]?.ms).toBeLessThan(peak - 170 * 60_000);
    expect(asked[1]?.ms).toBe((asked[0]?.ms ?? 0) + 5 * 60_000);
    expect(asked[0]).toMatchObject({ type: 'shadow', of: 'solar' });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.change(screen.getByLabelText('Time, in minutes from the greatest eclipse'), { target: { value: '0' } });
    await settle();
    expect(shapes.mock.lastCall?.[0]).toMatchObject({ type: 'shadow', ms: expect.any(Number) });
    expect(screen.getByText(/\(\d\d:\d\d UTC\)$/, { selector: 'span' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole eclipse' }));
    expect(screen.getByText('Whole eclipse', { selector: 'span' })).toBeTruthy();
  });

  it('lists the eclipses a chosen place has seen and will see, to choose from, and can be hidden', async () => {
    const shapes = vi.fn<ShapeMaker>(async () => []);
    render(<EclipseWorkspace shapes={shapes}>heading</EclipseWorkspace>);
    await settle();
    fireEvent.change(screen.getByLabelText('City or latitude, longitude'), { target: { value: 'Madrid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await settle();
    // One beside the map, and one in the panel for phones.
    const places = screen.getAllByRole('region', { name: 'Eclipses at this place' });
    expect(places).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /^Next eclipse here:/ }).length).toBeGreaterThan(0);
    const next = screen.getAllByRole('list', { name: 'Next eclipses here' })[0] as HTMLElement;
    expect(next.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('list', { name: 'Previous eclipses here' })[0]).toBeTruthy();

    // Choosing one puts that eclipse on the map.
    const first = next.querySelector('button') as HTMLButtonElement;
    fireEvent.click(first);
    await settle();
    expect(window.location.hash).toMatch(/e=\d{4}-\d{2}-\d{2}/);

    fireEvent.click(screen.getAllByRole('button', { name: 'Hide the eclipses at this place' })[0] as HTMLElement);
    expect(screen.queryAllByRole('region', { name: 'Eclipses at this place' })).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Eclipses here' }));
    expect(screen.getAllByRole('region', { name: 'Eclipses at this place' })).toHaveLength(2);
  });
});
