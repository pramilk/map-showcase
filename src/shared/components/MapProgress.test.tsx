import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MapProgress } from './MapProgress';
import { Workspace } from './Workspace';

describe('MapProgress', () => {
  afterEach(cleanup);

  it('says what is being done, for how long, and how far along', () => {
    render(<MapProgress after={0} label="Finding the way, part 2 of 3" seconds={4} done={1} total={3} />);
    expect(screen.getByRole('status').textContent).toContain('Finding the way, part 2 of 3');
    expect(screen.getByText('4 s')).toBeTruthy();
    const bar = document.querySelector('progress') as HTMLProgressElement;
    expect(bar.max).toBe(3);
    expect(bar.value).toBe(1);
  });

  it('moves, with no value, when there is no way to tell how far along it is, and can be cancelled', () => {
    const onCancel = vi.fn();
    render(<MapProgress after={0} label="Drawing the eclipse…" onCancel={onCancel} />);
    expect(screen.queryByText(/ s$/)).toBeNull();
    expect((document.querySelector('progress') as HTMLProgressElement).hasAttribute('value')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe('MapProgress delay', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('stays hidden for work that is over within half a second, and shows for work that is not', () => {
    vi.useFakeTimers();
    const quick = render(<MapProgress label="Working" />);
    act(() => vi.advanceTimersByTime(499));
    expect(screen.queryByRole('status')).toBeNull();
    // The work ended: the bar is removed before it ever showed.
    quick.unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('status')).toBeNull();

    render(<MapProgress label="Still working" />);
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByRole('status').textContent).toContain('Still working');
  });
});

describe('Workspace progress', () => {
  afterEach(cleanup);

  it('shows the progress over the map, at the top in the middle, only while there is some', () => {
    const view = render(
      <Workspace panel={<p>panel</p>} map={<p>map</p>} progress={<MapProgress after={0} label="Working" />} />,
    );
    const status = screen.getByRole('status');
    // Above the panel's layer, centred, and clear of clicks except its own.
    expect(status.closest('.justify-center')?.className).toMatch(/top-3.*z-30|z-30.*top-3/);
    view.rerender(<Workspace panel={<p>panel</p>} map={<p>map</p>} progress={null} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
