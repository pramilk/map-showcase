import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseUnit } from '../../../shared/settings/testing/chooseUnit';
import type { ElevationSource } from '../services/ElevationSource';
import { ElevationWorkspace } from './ElevationWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

/** Rises 1 m per sample. */
const rising: ElevationSource = { elevations: async (points) => points.map((_, index) => index) };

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

  it('says so when the terrain cannot load', async () => {
    window.history.replaceState(null, '', '/#p=0,0');
    const broken: ElevationSource = { elevations: () => Promise.reject(new Error('offline')) };
    render(<ElevationWorkspace source={broken}>Heading</ElevationWorkspace>);
    expect((await screen.findByRole('alert')).textContent).toContain('could not load');
  });
});
