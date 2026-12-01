import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseUnit } from '../../../shared/settings/testing/chooseUnit';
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

  it('explains bad input and reads points from the address', () => {
    window.history.replaceState(null, '', '/#p=1,2');
    render(<DistanceWorkspace>Heading</DistanceWorkspace>);
    expect(screen.getByText('1.00000, 2.00000', { exact: false })).toBeTruthy();
    add('nowhere');
    expect(screen.getByRole('alert').textContent).toContain('decimal degrees');
  });
});
