import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDialog } from '../../../shared/components/testing/fakeDialog';
import type { DeliveryJob, DeliveryPlan } from '../domain/DeliveryPlan';
import type { DeliveryRouter } from '../services/DeliveryClient';
import { DeliveryWorkspace } from './DeliveryWorkspace';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

/** Visits the stops last to first, a minute apart from 9:00. */
const reversed = (job: DeliveryJob): DeliveryPlan => ({
  visits: job.stops
    .map((_, stop) => stop)
    .reverse()
    .map((stop, i) => ({
      stop,
      arrive: 9 * 3600 + 60 * (i + 1),
      depart: 0,
      waitSeconds: 0,
      lateSeconds: 0,
      driveSeconds: 60,
      metres: 500,
    })),
  totals: {
    finish: 10 * 3600,
    driveSeconds: 600,
    metres: 5000,
    lateSeconds: 0,
    lateStops: 0,
    priorityArrival: 0,
    missingLegs: 0,
  },
  legs: [],
  broken: [],
  leftOut: [],
});

const router = (plan = vi.fn(async (job: DeliveryJob) => reversed(job))) =>
  ({
    plan,
    costs: vi.fn(async () => ({
      rules: { driveSeconds: 600, finishSeconds: 600 },
      priority: { driveSeconds: 360, finishSeconds: 360, earlierSeconds: 1440 },
    })),
  }) satisfies DeliveryRouter;

const settle = () => act(() => vi.advanceTimersByTimeAsync(1000));

const type = async (text: string) => {
  fireEvent.change(screen.getByLabelText('Type or paste places'), { target: { value: text } });
  // The first place added sets the start, so the button says that until there is one.
  fireEvent.click(screen.getByRole('button', { name: /^(Add|Set start)$/ }));
  await settle();
};

const rows = () => within(screen.getByRole('list', { name: 'Stops' })).getAllByRole('listitem');

describe('DeliveryWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fakeDialog();
    window.history.replaceState(null, '', '/delivery-route-optimizer/');
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it('plans typed stops when asked, shows them in visit order, and keeps names out of the address', async () => {
    const delivery = router();
    render(<DeliveryWorkspace router={delivery}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery\n47.62, -122.32, Florist');
    expect(delivery.plan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Find the best order' }));
    await settle();
    expect(rows().map((row) => row.textContent)).toEqual([
      expect.stringContaining('Start'),
      expect.stringContaining('Florist9:01 AM'),
      expect.stringContaining('Bakery9:02 AM'),
    ]);
    expect(screen.getByRole('region', { name: 'Plan' }).textContent).toContain('10:00 AM');
    expect(window.location.hash).toContain('stops=47.61000,-122.31000;47.62000,-122.32000');
    expect(window.location.hash).not.toContain('Bakery');
    expect(screen.getByText(/Priority costs 6 min/)).toBeTruthy();
    // Google Maps gets the stops in the order planned: the last entered first.
    expect(screen.getByRole('button', { name: 'Share route' })).toBeTruthy();
    // Inside the closed share window until it is opened.
    const link = screen.getByRole('link', { name: 'Open part 1 in Google Maps', hidden: true }) as HTMLAnchorElement;
    expect(new URL(link.href).searchParams.get('waypoints')).toBe('47.62000,-122.32000|47.61000,-122.31000');
  });

  it('plans again when a rule changes, but not when a name does', async () => {
    const delivery = router();
    render(<DeliveryWorkspace router={delivery}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery');
    fireEvent.click(screen.getByRole('button', { name: 'Find the best order' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /Bakery/, expanded: false }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Cafe' } });
    await settle();
    expect(delivery.plan).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText('Priority: serve early if practical'));
    await settle();
    expect(delivery.plan).toHaveBeenCalledTimes(2);
    expect(delivery.plan.mock.lastCall?.[0].stops[0]).toMatchObject({ priority: true });
    expect(window.location.hash).toContain(',p');
  });

  it('plans a run from its address at once, and shows why planning failed', async () => {
    window.history.replaceState(null, '', '#from=47.60000,-122.30000&stops=47.61000,-122.31000');
    const delivery = router(vi.fn(async () => Promise.reject(new Error('The start is too far from any road.'))));
    render(<DeliveryWorkspace router={delivery}>heading</DeliveryWorkspace>);
    await settle();
    expect(screen.getByRole('alert').textContent).toContain('too far from any road');
    expect(screen.getByRole('button', { name: 'Find the best order' })).toBeTruthy();
  });

  it('flags a priority from the row, and clears options one at a time or all at once', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery');
    const flag = () => screen.getByRole('button', { name: 'Priority for stop 1' });
    fireEvent.click(flag());
    await settle();
    expect(flag().getAttribute('aria-pressed')).toBe('true');
    expect(window.location.hash).toContain(',p');

    fireEvent.click(screen.getByRole('button', { name: /Bakery/, expanded: false }));
    fireEvent.change(screen.getByLabelText('Arrive by'), { target: { value: '10:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove the deadline' }));
    await settle();
    expect(window.location.hash).not.toContain('w:');
    expect(window.location.hash).toContain(',p');

    fireEvent.click(screen.getByRole('button', { name: 'Clear this stop’s options' }));
    await settle();
    expect(window.location.hash).not.toContain(',p');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByLabelText('Arrive by')).toBeNull();
  });

  it('gives several stops the same options together', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery\n47.62, -122.32, Florist\n47.63, -122.33, Cafe');
    fireEvent.click(screen.getByRole('button', { name: 'Select several' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Bakery/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Cafe/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Make priority' }));
    fireEvent.change(screen.getByLabelText('Arrive by'), { target: { value: '11:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply to 2 stops' }));
    await settle();
    expect(window.location.hash).toContain(
      'stops=47.61000,-122.31000,p,w:-660;47.62000,-122.32000;47.63000,-122.33000,p,w:-660',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear their options' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByRole('button', { name: 'Apply to 3 stops' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await settle();
    expect(window.location.hash).not.toContain(',p');
    expect(screen.queryByRole('checkbox', { name: /Bakery/ })).toBeNull();
  });

  it('saves all the places of a run and puts them into a later one', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery');
    fireEvent.click(screen.getByRole('button', { name: 'Saved places' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save all 2 places of this run' }));
    await settle();
    expect(screen.getByRole('status').textContent).toBe('2 places saved in this browser.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all stops' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Add all to this run' }));
    await settle();
    expect(window.location.hash).toContain('from=47.60000,-122.30000&stops=47.61000,-122.31000');
    fireEvent.click(screen.getByRole('button', { name: 'Delete saved place Bakery' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));
    fireEvent.click(screen.getByRole('button', { name: 'Press again to delete' }));
    await settle();
    expect(screen.queryByRole('list', { name: 'Saved places' })).toBeNull();
    expect(window.location.hash).not.toContain('Bakery');
  });

  it('keeps an order set by hand, and can go back to the best one', async () => {
    const delivery = router();
    render(<DeliveryWorkspace router={delivery}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery\n47.62, -122.32, Florist');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Move stop 1' }), { key: 'ArrowDown' });
    await settle();
    expect(window.location.hash).toContain('stops=47.62000,-122.32000;47.61000,-122.31000&own=1');
    expect(screen.getByRole('button', { name: 'Time my order' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Find the best order instead' }));
    await settle();
    expect(window.location.hash).not.toContain('own=1');
  });

  it('looks up a typed address and adds it', async () => {
    const search = vi.fn(async () => [{ address: '1 MAIN ST, SEATTLE, WA', lat: 47.6, lon: -122.3 }]);
    render(
      <DeliveryWorkspace router={router()} geocoder={{ search }}>
        heading
      </DeliveryWorkspace>,
    );
    await type('47.5, -122.3');
    await type('1 Main St, Seattle, WA');
    // The answer arrives during the wait above; the address is written a moment after that.
    await settle();
    expect(search).toHaveBeenCalledExactlyOnceWith('1 Main St, Seattle, WA');
    expect(screen.getByText('1 MAIN ST, SEATTLE, WA')).toBeTruthy();
    expect(window.location.hash).toContain('stops=47.60000,-122.30000');
    expect(window.location.hash).not.toContain('MAIN');
  });

  it('offers saved places, then suggested addresses, and looks up only the one chosen', async () => {
    const search = vi.fn(async () => [{ address: 'BING NAME', lat: 47.6, lon: -122.3 }]);
    const suggest = vi.fn(async () => [{ text: '1 Main St, Seattle, WA 98101' }, { text: '1 Main Ave, Tacoma, WA' }]);
    render(
      <DeliveryWorkspace router={router()} geocoder={{ search }} suggester={{ suggest }}>
        heading
      </DeliveryWorkspace>,
    );
    await type('47.6, -122.3\n47.61, -122.31, 1 Main Bakery');
    fireEvent.click(screen.getByRole('button', { name: 'Save stop 1' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Remove stop 1' }));
    fireEvent.change(screen.getByLabelText('Type or paste places'), { target: { value: '1 main' } });
    await settle();
    expect(suggest).toHaveBeenCalledExactlyOnceWith('1 main', expect.anything(), expect.anything());
    expect(search).not.toHaveBeenCalled();
    const saved = screen.getByRole('list', { name: 'From your saved places' });
    expect(within(saved).getAllByRole('button')).toHaveLength(1);
    const suggested = screen.getByRole('list', { name: 'Suggested addresses' });
    fireEvent.click(within(suggested).getByRole('button', { name: '1 Main St, Seattle, WA 98101' }));
    await settle();
    expect(search).toHaveBeenCalledExactlyOnceWith('1 Main St, Seattle, WA 98101');
    expect(screen.getByText('1 Main St, Seattle, WA 98101')).toBeTruthy();
    expect(window.location.hash).toContain('47.60000,-122.30000');
    expect(window.location.hash).not.toContain('Main');
    expect((screen.getByLabelText('Type or paste places') as HTMLTextAreaElement).value).toBe('');
  });

  it('says the first place is the start, and then that the box adds stops', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    expect(screen.getByRole('button', { name: 'Set start' })).toBeTruthy();
    expect((screen.getByLabelText('Type or paste places') as HTMLTextAreaElement).placeholder).toMatch(
      /^Start address/,
    );
    expect(screen.getByText(/first place you add is the start/)).toBeTruthy();
    await type('47.6, -122.3');
    expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
    expect((screen.getByLabelText('Type or paste places') as HTMLTextAreaElement).placeholder).toMatch(/^Add a stop/);
    expect(screen.queryByText(/first place you add is the start/)).toBeNull();
  });

  it('closes the suggestions when focus leaves the box, and brings them back when it returns', async () => {
    const suggest = vi.fn(async () => [{ text: '1 Main St, Seattle, WA 98101' }]);
    render(
      <DeliveryWorkspace router={router()} suggester={{ suggest }}>
        heading
      </DeliveryWorkspace>,
    );
    const box = screen.getByLabelText('Type or paste places');
    fireEvent.change(box, { target: { value: '1 main' } });
    await settle();
    expect(screen.getByRole('list', { name: 'Suggested addresses' })).toBeTruthy();
    fireEvent.blur(box, { relatedTarget: document.body });
    expect(screen.queryByRole('list', { name: 'Suggested addresses' })).toBeNull();
    fireEvent.focus(box);
    expect(screen.getByRole('list', { name: 'Suggested addresses' })).toBeTruthy();
    // Moving into the list itself keeps it.
    fireEvent.blur(box, { relatedTarget: screen.getByRole('button', { name: '1 Main St, Seattle, WA 98101' }) });
    expect(screen.getByRole('list', { name: 'Suggested addresses' })).toBeTruthy();
  });

  it('asks as soon as a house number is typed', async () => {
    const suggest = vi.fn(async () => []);
    render(
      <DeliveryWorkspace router={router()} suggester={{ suggest }}>
        heading
      </DeliveryWorkspace>,
    );
    fireEvent.change(screen.getByLabelText('Type or paste places'), { target: { value: '22984' } });
    await settle();
    expect(suggest).toHaveBeenCalledExactlyOnceWith('22984', expect.anything(), expect.anything());
  });

  it('does not ask for suggestions for coordinates', async () => {
    const suggest = vi.fn(async () => []);
    render(
      <DeliveryWorkspace router={router()} suggester={{ suggest }}>
        heading
      </DeliveryWorkspace>,
    );
    fireEvent.change(screen.getByLabelText('Type or paste places'), { target: { value: '47.6, -122.3' } });
    await settle();
    expect(suggest).not.toHaveBeenCalled();
  });

  it('adds a new place straight into the saved ones', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Saved places' }));
    fireEvent.change(screen.getByLabelText('Address or coordinates to save'), {
      target: { value: '47.6, -122.3, Depot' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save place' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Add Depot' })).toBeTruthy();
    expect(window.location.hash).toBe('');
  });

  it('saves one place from its row, and offers it when its name is typed', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery Lane');
    fireEvent.click(screen.getByRole('button', { name: 'Save stop 1' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Save stop 1' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Remove stop 1' }));
    fireEvent.change(screen.getByLabelText('Type or paste places'), { target: { value: 'bak' } });
    const offered = screen.getByRole('list', { name: 'From your saved places' });
    fireEvent.click(within(offered).getByRole('button', { name: 'Bakery Lane' }));
    await settle();
    expect(window.location.hash).toContain('stops=47.61000,-122.31000');
    expect((screen.getByLabelText('Type or paste places') as HTMLTextAreaElement).value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Save stop 1' }));
    await settle();
    expect(window.localStorage.getItem('saved-places')).toBeNull();
  });

  it('makes way for a dragged stop, and takes the order when it is let go', async () => {
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3\n47.61, -122.31, Bakery\n47.62, -122.32, Florist');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Move stop 1' }));
    // Nothing has a size here, so any height is below every row.
    fireEvent.pointerMove(window, { clientY: 500 });
    expect(rows()[1]?.textContent).toContain('Florist');
    expect(window.location.hash).not.toContain('own=1');
    fireEvent.pointerUp(window);
    await settle();
    expect(window.location.hash).toContain('stops=47.62000,-122.32000;47.61000,-122.31000&own=1');
  });

  it('shows the start by its name, and still does after a reload', async () => {
    const view = render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await type('47.6, -122.3, Depot Road\n47.61, -122.31, Bakery');
    await settle();
    expect(screen.getByText('Depot Road')).toBeTruthy();
    expect(window.location.hash).not.toContain('Depot');
    view.unmount();
    render(<DeliveryWorkspace router={router()}>heading</DeliveryWorkspace>);
    await settle();
    expect(screen.getByText('Depot Road')).toBeTruthy();
    expect(screen.getByText('Bakery')).toBeTruthy();
  });

  it('can load an example and clear it', async () => {
    const delivery = router();
    render(<DeliveryWorkspace router={delivery}>heading</DeliveryWorkspace>);
    fireEvent.click(screen.getByRole('button', { name: 'Show an example in Seattle' }));
    await settle();
    expect(rows()).toHaveLength(9);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all stops' }));
    await settle();
    expect(screen.queryByRole('list', { name: 'Stops' })).toBeNull();
  });
});
