import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DisputedWorkspace } from './DisputedWorkspace';

describe('DisputedWorkspace', () => {
  beforeEach(() => window.history.replaceState(null, '', '/disputed-borders-map/'));
  afterEach(cleanup);

  it('shows an area as a chosen viewpoint draws it', async () => {
    render(<DisputedWorkspace>heading</DisputedWorkspace>);
    fireEvent.click(await screen.findByRole('button', { name: 'Crimea, as Russia shows it' }));
    expect((await screen.findByRole('status')).textContent).toContain('Russia');
    await waitFor(() => expect(window.location.hash).toBe('#area=crimea&view=RU'));
    fireEvent.change(screen.getByLabelText('Viewpoint'), { target: { value: '' } });
    await waitFor(() => expect(window.location.hash).toBe('#area=crimea'));
    fireEvent.click(screen.getByRole('button', { name: 'Back to all areas' }));
    expect(screen.getByRole('list', { name: 'Disputed areas' }).children.length).toBeGreaterThan(20);
    expect(screen.getByRole('region', { name: 'Disclaimer' })).toBeTruthy();
  });
});
