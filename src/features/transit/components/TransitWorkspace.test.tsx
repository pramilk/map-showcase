import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Journey } from '../domain/journeys';
import type { TransitSearch } from '../services/TransitClient';
import type { PlanAnswer, ReachAnswer, TimetableInfo } from '../services/transitMessages';
import { TransitWorkspace } from './TransitWorkspace';
import { colorFor, hexOverlay, pinOverlay, tripOverlay } from './transitOverlay';

vi.mock('../../../shared/map/MapCanvas', () => ({ MapCanvas: () => null }));

const info: TimetableInfo = {
  region: 'seattle',
  kind: 'weekday',
  date: '2027-01-04',
  validFrom: '2026-11-23',
  validUntil: '2027-03-26',
  agencies: [],
  streets: true,
};
const stop = (name: string, lat: number, lon: number) => ({ name, lat, lon });
const journey: Journey = {
  depart: 8 * 3600 + 60,
  arrive: 8 * 3600 + 25 * 60,
  legs: [
    { kind: 'walk', from: null, to: stop('Westlake', 47.611, -122.337), depart: 8 * 3600 + 60, arrive: 8 * 3600 + 600 },
    {
      kind: 'ride',
      routeIndex: 0,
      route: '1 Line',
      description: 'Lynnwood - Federal Way',
      vehicle: 'tram',
      color: '#28813f',
      textColor: '#ffffff',
      agency: 'Sound Transit',
      headsign: 'Lynnwood City Center',
      from: stop('Westlake', 47.611, -122.337),
      to: stop('Univ of Washington', 47.649, -122.304),
      depart: 8 * 3600 + 600,
      arrive: 8 * 3600 + 16 * 60,
      path: [
        [-122.337, 47.611],
        [-122.304, 47.649],
      ],
      stops: 2,
      between: [stop('Capitol Hill', 47.619, -122.32)],
    },
    {
      kind: 'walk',
      from: stop('Univ of Washington', 47.649, -122.304),
      to: null,
      depart: 8 * 3600 + 960,
      arrive: 8 * 3600 + 1500,
    },
  ],
};

const run = vi.fn<TransitSearch['run']>(async (job, _signal, onLoading) => {
  onLoading();
  if (job.type === 'reach') {
    const answer: ReachAnswer = {
      type: 'reach',
      info,
      samples: job.windowMinutes ? 15 : 1,
      nearStop: true,
      routes: {},
      hexes: { type: 'FeatureCollection', features: [] },
    };
    return answer;
  }
  const answer: PlanAnswer = {
    type: 'plan',
    info,
    journeys: [journey],
    lastBack: { depart: 24.5 * 3600, arrive: 25 * 3600 },
  };
  return answer;
});
/** The last search asked for, leaving out the stops and the live vehicles drawn on the map. */
const lastJob = () =>
  run.mock.calls
    .map(([job]) => job)
    .filter((job) => job.type !== 'stops' && job.type !== 'vehicles')
    .at(-1);
const settle = () => act(() => vi.advanceTimersByTimeAsync(600));

describe('TransitWorkspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, '', '/transit-reach-map/');
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    run.mockClear();
  });

  it('maps the reach from a start, following the day, time, limit and way of timing', async () => {
    render(<TransitWorkspace search={{ run }}>heading</TransitWorkspace>);
    await settle();
    expect(run).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Pike Place Market, Seattle/ }));
    await settle();
    expect(lastJob()).toMatchObject({
      type: 'reach',
      region: 'seattle',
      kind: 'weekday',
      time: 8 * 3600,
      windowMinutes: 30,
      maxMinutes: 60,
    });
    expect(screen.getByText(/Monday,? 4 January 2027, a typical weekday/).textContent).toContain(
      'Walks follow the streets',
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Sun' }));
    fireEvent.click(screen.getByRole('radio', { name: '30' }));
    fireEvent.change(screen.getByLabelText('Time to leave'), { target: { value: '17:30' } });
    await settle();
    expect(lastJob()).toMatchObject({
      kind: 'sunday',
      time: 17.5 * 3600,
      windowMinutes: 30,
      maxMinutes: 30,
    });
    expect(window.location.hash).toBe('#from=47.60970,-122.34220&day=sunday&at=17:30&t=30');
    // Leaving now is the one minute it is, not a typical over half an hour.
    fireEvent.click(screen.getByRole('radio', { name: 'Now' }));
    await settle();
    expect(lastJob()).toMatchObject({ type: 'reach', windowMinutes: 0 });
  });

  it('maps where you can come from to arrive by a time, leaving now, and within the longest walk', async () => {
    window.history.replaceState(null, '', '#from=47.60970,-122.34220');
    render(<TransitWorkspace search={{ run }}>heading</TransitWorkspace>);
    await settle();
    expect(lastJob()).toMatchObject({ type: 'reach', maxWalkMinutes: 15 });
    expect(lastJob()).not.toHaveProperty('arrive');

    fireEvent.click(screen.getByRole('radio', { name: 'Arrive by' }));
    fireEvent.change(screen.getByLabelText('Time to arrive by'), { target: { value: '09:15' } });
    fireEvent.change(screen.getByRole('slider', { name: 'Longest walk to a stop, in minutes' }), {
      target: { value: '5' },
    });
    await settle();
    expect(lastJob()).toMatchObject({ type: 'reach', arrive: true, time: 9.25 * 3600, maxWalkMinutes: 5 });
    expect(screen.getByText('Minutes to get to the pin')).toBeTruthy();
    expect(window.location.hash).toBe('#from=47.60970,-122.34220&when=arrive&at=09:15&walk=5');

    // Saturday 5 December 2026, 14:37 in Seattle.
    vi.setSystemTime(new Date('2026-12-05T22:37:00Z'));
    fireEvent.click(screen.getByRole('radio', { name: 'Now' }));
    await settle();
    expect(lastJob()).toMatchObject({ type: 'reach', kind: 'saturday', time: 14 * 3600 + 37 * 60 });
    expect(lastJob()).not.toHaveProperty('arrive');
    expect(screen.getByText('2:37 pm')).toBeTruthy();
    expect(window.location.hash).toBe('#from=47.60970,-122.34220&when=now&at=09:15&walk=5');

    fireEvent.change(screen.getByRole('slider', { name: 'Longest walk to a stop, in minutes' }), {
      target: { value: '45' },
    });
    await settle();
    expect(lastJob()).toMatchObject({ type: 'reach', maxWalkMinutes: 45 });
    expect(screen.getByText(/Past 15 minutes from a stop/)).toBeTruthy();
  });

  it('lists the ways from A to B and opens the first to its steps', async () => {
    window.history.replaceState(null, '', '#mode=trip&from=47.60970,-122.34220&to=47.65530,-122.30350');
    render(<TransitWorkspace search={{ run }}>heading</TransitWorkspace>);
    await settle();
    expect(lastJob()).toMatchObject({ type: 'plan', count: 4 });
    // The vehicles of the chosen way's ride, and no others.
    const live = run.mock.calls.map(([job]) => job).find((job) => job.type === 'vehicles');
    expect(live).toMatchObject({ type: 'vehicles', want: [{ route: 0 }] });
    // Its vehicles are live, so the switch says so, and cannot be turned off from under them.
    const liveSwitch = screen.getByRole('switch', { name: /Live times/ }) as HTMLInputElement;
    expect(liveSwitch.checked).toBe(true);
    expect(liveSwitch.disabled).toBe(true);
    const option = screen.getByRole('button', { name: 'Leave 8:01 am, arrive 8:25 am, 24 min, 0 changes' });
    expect(option.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(/Last ride back to A/).parentElement?.textContent).toContain('12:30 am (after midnight)');
    const card = option.parentElement as HTMLElement;
    expect(within(card).getByText(/Light rail towards Lynnwood City Center/)).toBeTruthy();
    expect(within(card).getByText(/Walk 9 min to Westlake/)).toBeTruthy();
    expect(within(card).getByText(/Walk 9 min to B/)).toBeTruthy();
  });

  it('asks for the end of a trip once it has a start, and says when there is no way', async () => {
    window.history.replaceState(null, '', '#mode=trip&from=47.60970,-122.34220');
    const none = vi.fn<TransitSearch['run']>(async () => ({ type: 'plan', info, journeys: [], lastBack: null }));
    const { unmount } = render(<TransitWorkspace search={{ run: none }}>heading</TransitWorkspace>);
    await settle();
    expect(screen.getByText('Now type where you are going, or click it on the map.')).toBeTruthy();
    unmount();
    window.history.replaceState(null, '', '#mode=trip&from=47.60970,-122.34220&to=47.65530,-122.30350');
    render(<TransitWorkspace search={{ run: none }}>heading</TransitWorkspace>);
    await settle();
    expect(screen.getByRole('status').textContent).toContain('No way by transit within three hours');
  });

  it('takes A and B from the boxes, and swaps them', async () => {
    window.history.replaceState(null, '', '#mode=trip&from=47.60970,-122.34220&to=47.65530,-122.30350');
    render(<TransitWorkspace search={{ run }}>heading</TransitWorkspace>);
    await settle();
    expect(screen.getByLabelText('From (A)')).toBeTruthy();
    expect(screen.getByLabelText('To (B)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Swap A and B' }));
    await settle();
    expect(window.location.hash).toBe('#mode=trip&from=47.65530,-122.30350&to=47.60970,-122.34220');
  });

  it('says why a search failed', async () => {
    window.history.replaceState(null, '', '#from=47.60000,-122.30000');
    const failing = vi.fn(async () => Promise.reject(new Error('There is no timetable for this area yet.')));
    render(<TransitWorkspace search={{ run: failing }}>heading</TransitWorkspace>);
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('There is no timetable for this area yet.');
  });

  it('shows the credit and terms the feeds ask for', () => {
    render(<TransitWorkspace search={{ run }}>heading</TransitWorkspace>);
    expect(screen.getByText(/provided by permission of King County/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sound Transit data terms' }).getAttribute('href')).toContain(
      'soundtransit.org',
    );
  });
});

describe('the transit map layers', () => {
  it('colours hexagons by band, under the names', () => {
    expect(colorFor(0, 60)).toBe('#0b3d2e');
    expect(colorFor(59.5, 60)).toBe('#c4dc9a');
    const overlay = hexOverlay(
      {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { index: 0, m: 12, lo: 10, hi: 15, via: '40', t: 8 * 3600 },
            geometry: { type: 'Polygon', coordinates: [[]] },
          },
        ],
      },
      60,
    );
    expect(overlay.under).toBe('labels');
    expect(overlay.data.features[0]?.properties?.['color']).toBe(colorFor(12, 60));
  });

  it('numbers the pins of a trip so each can be dragged', () => {
    const pins = pinOverlay([
      { point: { lat: 1, lon: 2 }, label: 'A' },
      { point: { lat: 3, lon: 4 }, label: 'B' },
    ]);
    expect(pins.data.features.map((pin) => [pin.properties?.['index'], pin.properties?.['badge']])).toEqual([
      [0, 'badge-A'],
      [1, 'badge-B'],
    ]);
  });

  it('draws rides in their colours and walks between the ends and the stops', () => {
    const overlay = tripOverlay({ lat: 47.6097, lon: -122.3422 }, { lat: 47.6553, lon: -122.3035 }, journey);
    expect(overlay.data.features.map((feature) => feature.properties?.['kind'])).toEqual([
      'walk',
      'ride',
      'walk',
      // Where you get on, the stop passed on the way, and where you get off.
      'stop',
      'stop',
      'stop',
    ]);
    expect(tripOverlay(null, null, null).data.features).toEqual([]);
  });
});
