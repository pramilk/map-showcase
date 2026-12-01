import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { geotaggedJpeg } from '../domain/photoFixtures';
import { PhotoWorkspace } from './PhotoWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

describe('PhotoWorkspace', () => {
  afterEach(cleanup);

  it('places chosen photos, and counts what it could not place', async () => {
    render(<PhotoWorkspace>heading</PhotoWorkspace>);
    const jpeg = new File([geotaggedJpeg(47.6, -122.3, '2026:06:01 12:00:00')], 'pier.jpg', { type: 'image/jpeg' });
    const note = new File(['hello'], 'note.txt', { type: 'text/plain' });
    const input = screen.getByLabelText('Choose photos');
    fireEvent.change(input, { target: { files: [jpeg, note] } });
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('1 of 1 photos placed'));
    expect(screen.getByRole('status').textContent).toContain('1 not photos');
    expect(screen.getByRole('button', { name: /pier\.jpg/ })).toBeTruthy();
    expect(window.location.hash).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
