import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DistanceWorkspace } from './DistanceWorkspace';

// MapLibre needs WebGL; the map itself is covered by the browser tests.
vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const add = (value: string) => {
  fireEvent.change(screen.getByLabelText('Latitude, longitude'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

describe('DistanceWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));
  afterEach(cleanup);

  it('adds, measures, converts and removes points', () => {
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    add('0, 0');
    add('0, 1');
    expect(screen.getByText('69.17 mi', { selector: 'strong' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Units'), { target: { value: 'km' } });
    expect(window.location.hash).toBe('#p=0.00000,0.00000;0.00000,1.00000&u=km');

    fireEvent.click(screen.getByRole('button', { name: 'Remove point 2' }));
    expect(screen.getByText('0.000 km', { selector: 'strong' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all points' }));
    expect(window.location.hash).toBe('#u=km');
  });

  it('explains bad input and reads points from the address', () => {
    window.history.replaceState(null, '', '/#p=1,2');
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    expect(screen.getByText('1.00000, 2.00000', { exact: false })).toBeTruthy();
    add('nowhere');
    expect(screen.getByRole('alert').textContent).toContain('decimal degrees');
  });
});
