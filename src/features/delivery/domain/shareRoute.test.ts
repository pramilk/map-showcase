import { describe, expect, it } from 'vitest';
import { DeliveryDraft } from './DeliveryDraft';
import type { DeliveryPlan } from './DeliveryPlan';
import { drivenPoints, googleMapsParts, stopListText } from './shareRoute';

const at = (lat: number) => ({ lat, lon: -122 });
const draft = new DeliveryDraft(at(1), [{ point: at(2), name: 'Bakery', priority: true }, { point: at(3) }]);
const plan = {
  visits: [
    { stop: 1, arrive: 9 * 3600 + 300 },
    { stop: 0, arrive: 9 * 3600 + 900 },
  ],
  totals: { finish: 10 * 3600 },
} as unknown as DeliveryPlan;

describe('sharing a run', () => {
  it('lists the places in the order driven, with or without the way back', () => {
    expect(drivenPoints(draft, plan)).toEqual([at(1), at(3), at(2), at(1)]);
    expect(drivenPoints(draft.withSettings({ returnToStart: false }), plan)).toHaveLength(3);
    expect(drivenPoints(draft, { ...plan, visits: [] })).toEqual([]);
  });

  it('makes a Google Maps link that keeps the order', () => {
    const [part, ...rest] = googleMapsParts(drivenPoints(draft, plan), 9);
    expect(rest).toEqual([]);
    const query = new URL(part?.url ?? '').searchParams;
    expect(query.get('origin')).toBe('1.00000,-122.00000');
    expect(query.get('waypoints')).toBe('3.00000,-122.00000|2.00000,-122.00000');
    expect(query.get('destination')).toBe('1.00000,-122.00000');
    expect(part).toMatchObject({ from: 0, to: 3 });
  });

  it('splits a long run into parts that join up', () => {
    const points = Array.from({ length: 10 }, (_, i) => at(i));
    const parts = googleMapsParts(points, 3);
    expect(parts.map(({ from, to }) => [from, to])).toEqual([
      [0, 4],
      [4, 8],
      [8, 9],
    ]);
    expect(new URL(parts[1]?.url ?? '').searchParams.get('origin')).toBe('4.00000,-122.00000');
    expect(new URL(parts[2]?.url ?? '').searchParams.has('waypoints')).toBe(false);
  });

  it('writes the run as text with times and names', () => {
    expect(stopListText(draft, plan)).toBe(
      [
        '9:00 AM  Start  (1.00000,-122.00000)',
        '9:05 AM  1. 3.0000, -122.0000  (3.00000,-122.00000)',
        '9:15 AM  2. Bakery [priority]  (2.00000,-122.00000)',
        '10:00 AM  Back at the start',
      ].join('\n'),
    );
  });
});
