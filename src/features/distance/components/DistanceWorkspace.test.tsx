import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DistanceWorkspace } from './DistanceWorkspace';

// MapLibre needs WebGL; the map itself is covered by the browser tests.
vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const add = (value: string) => {
  fireEvent.change(screen.getByLabelText('Latitude, longitude'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

const total = () => document.querySelector('strong')?.textContent;

describe('DistanceWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));
  afterEach(cleanup);

  it('adds, measures, converts and removes points', async () => {
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    add('0, 0');
    add('0, 1');
    expect(total()).toBe('69.17 mi');

    fireEvent.click(screen.getByRole('radio', { name: 'Kilometres' }));
    await waitFor(() => expect(window.location.hash).toBe('#p=0.00000,0.00000;0.00000,1.00000&u=km'));

    fireEvent.click(screen.getByRole('button', { name: 'Remove point 2' }));
    expect(total()).toBe('0.000 km');

    fireEvent.click(screen.getByRole('button', { name: 'Clear all points' }));
    await waitFor(() => expect(window.location.hash).toBe('#u=km'));
  });

  it('explains bad input and reads points from the address', () => {
    window.history.replaceState(null, '', '/#p=1,2');
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    expect(screen.getByText('1.00000, 2.00000', { exact: false })).toBeTruthy();
    add('nowhere');
    expect(screen.getByRole('alert').textContent).toContain('decimal degrees');
  });
});
