import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectionWorkspace } from './ProjectionWorkspace';

const settle = () => act(() => vi.advanceTimersByTimeAsync(500));

describe('ProjectionWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/map-projections-explorer/');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('changes and compares projections, turning with the arrow keys', async () => {
    render(<ProjectionWorkspace>heading</ProjectionWorkspace>);
    await settle();
    fireEvent.change(screen.getByLabelText('Projection'), { target: { value: 'mercator' } });
    fireEvent.change(screen.getByLabelText('Compare with'), { target: { value: 'mollweide' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Equal circles/ }));
    fireEvent.keyDown(screen.getByRole('group', { name: /in the Mercator projection/ }), { key: 'ArrowRight' });
    await settle();
    expect(screen.getAllByRole('group', { name: /World map in the/ })).toHaveLength(2);
    expect(window.location.hash).toMatch(/^#p=mercator&vs=mollweide&c=\d+,0&tissot=1$/);
  });

  it('draws pasted data, and says when it cannot read it', async () => {
    render(<ProjectionWorkspace>heading</ProjectionWorkspace>);
    await settle();
    const box = screen.getByLabelText('GeoJSON, KML, GPX, WKT or CSV to draw');
    fireEvent.change(box, { target: { value: 'hello there' } });
    expect(screen.getByRole('alert').textContent).toContain('Could not recognise');
  });
});
