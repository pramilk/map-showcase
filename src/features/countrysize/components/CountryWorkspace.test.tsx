import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountryWorkspace } from './CountryWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

describe('CountryWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/country-size-comparison/'));
  afterEach(cleanup);

  it('compares two countries, sends one home and removes it', async () => {
    render(<CountryWorkspace>heading</CountryWorkspace>);
    fireEvent.click(await screen.findByRole('button', { name: 'Greenland and DR Congo' }));
    expect((await screen.findByRole('status')).textContent).toMatch(/times the size of Greenland/);
    await waitFor(() => expect(window.location.hash).toBe('#c=180;304:-4,2'));
    fireEvent.click(screen.getByRole('button', { name: 'Send home' }));
    await waitFor(() => expect(window.location.hash).toBe('#c=180;304'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Greenland' }));
    await waitFor(() => expect(window.location.hash).toBe('#c=180'));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
