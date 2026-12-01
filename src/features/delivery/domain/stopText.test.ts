import { describe, expect, it } from 'vitest';
import type { DeliveryPlan } from './DeliveryPlan';
import { stopLabels, stopName, stopTags } from './stopText';

const point = { lat: 47.6, lon: -122.3 };

describe('stop text', () => {
  it('names a stop by its name or coordinates', () => {
    expect(stopName({ point, name: 'Depot' })).toBe('Depot');
    expect(stopName({ point })).toBe('47.6000, -122.3000');
  });

  it('numbers pins by visit once planned, marking stops left out', () => {
    const stops = [{ point }, { point }, { point }];
    expect(stopLabels(stops, null)).toEqual(['1', '2', '3']);
    const plan = { visits: [{ stop: 2 }, { stop: 0 }] } as unknown as DeliveryPlan;
    expect(stopLabels(stops, plan)).toEqual(['2', '!', '1']);
  });

  it('lists what the plan found before the rules', () => {
    const stop = { point, priority: true, place: 'last' as const, after: 1, to: 600, serviceMinutes: 2 };
    const visit = { stop: 0, arrive: 0, depart: 0, waitSeconds: 120, lateSeconds: 300, driveSeconds: 0, metres: 0 };
    expect(stopTags(stop, visit, false, () => '2. Depot').map((tag) => tag.text)).toEqual([
      'Waits 2 min',
      'Late by 5 min',
      'Priority',
      'Among the last',
      'After 2. Depot',
      'By 10:00 AM',
      '2 min here',
    ]);
    expect(stopTags({ point, place: 3, from: 540 }, undefined, true, String)).toEqual([
      { text: 'Not on the route', warning: true },
      { text: 'Always number 3' },
      { text: 'From 9:00 AM' },
    ]);
  });
});
