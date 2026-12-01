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
});
