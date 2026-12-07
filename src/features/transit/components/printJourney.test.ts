import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Journey } from '../domain/journeys';
import { printJourney } from './printJourney';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const STOP = { name: 'Westlake', lat: 47.61, lon: -122.34 };
const journey: Journey = {
  depart: 8 * 3600,
  arrive: 8 * 3600 + 1500,
  fare: { amounts: { adult: 3, youth: 0, reduced: 1 }, complete: true },
  legs: [
    { kind: 'walk', from: null, to: STOP, depart: 8 * 3600, arrive: 8 * 3600 + 300 },
    {
      kind: 'ride',
      routeIndex: 0,
      route: '<b>14</b>',
      description: '',
      vehicle: 'bus',
      color: 'red;background:url(x)',
      textColor: '#000000',
      agency: 'Metro',
      headsign: 'Downtown',
      from: STOP,
      to: { ...STOP, name: 'Pine St' },
      depart: 8 * 3600 + 300,
      arrive: 8 * 3600 + 1500,
      path: [],
      stops: 3,
      between: [],
    },
  ],
};

describe('printJourney', () => {
  it('lays out the steps and the fare on a page of its own, taking every name as text and every colour as plain hex', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    printJourney(journey, 'Home', 'Work');
    const page = document.querySelector('iframe')?.contentDocument;
    expect(page?.querySelector('h1')?.textContent).toBe('Home to Work');
    expect(page?.querySelector('.sub')?.textContent).toBe('Leave 8:00 am, arrive 8:25 am, 25 min');
    expect(page?.querySelectorAll('tbody tr')).toHaveLength(3);
    const badge = page?.querySelector<HTMLElement>('.badge');
    expect(badge?.textContent).toBe('<b>14</b>');
    expect(page?.querySelector('.badge b')).toBeNull();
    // A colour that is not plain hex is not used.
    expect(badge?.style.background).not.toContain('url');
    expect(page?.querySelector('.fare')?.textContent).toContain('$3.00 adult');
  });
});
