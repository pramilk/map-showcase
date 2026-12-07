import { describe, expect, it } from 'vitest';
import { firstRide, markLive } from './journeyLive';
import type { Journey, RideLeg } from './journeys';
import type { LiveTime } from './liveMatch';

const day = { stopIds: ['kcm:1', 'kcm:2'], tripRoute: Uint32Array.from([7, 7, 9]) };

function ride(depart: number, routeIndex = 7): RideLeg {
  return {
    kind: 'ride',
    routeIndex,
    route: '14',
    description: '',
    vehicle: 'bus',
    color: '#f5a800',
    textColor: '#000000',
    agency: 'Metro',
    headsign: 'Downtown',
    from: { id: 'kcm:2', name: 'Pine', lat: 0, lon: 0 },
    to: { id: 'kcm:1', name: 'Main', lat: 0, lon: 0 },
    depart,
    arrive: depart + 600,
    path: [],
    stops: 2,
    between: [],
  };
}
const journey = (leg: RideLeg): Journey => ({
  depart: leg.depart - 120,
  arrive: leg.arrive,
  legs: [{ kind: 'walk', from: null, to: null, depart: leg.depart - 120, arrive: leg.depart }, leg],
});

describe('markLive', () => {
  it('marks the first ride with how late its own trip is, matched by route and scheduled time', () => {
    const leg = ride(30_000);
    // Trip 0 is the one scheduled for 30,000, running four minutes late; trip 1 is another time; trip 2 another route.
    const due = new Map<number, LiveTime>([
      [1, { time: 30_900 + 60, late: 60 }],
      [2, { time: 30_000 + 600, late: 600 }],
      [0, { time: 30_240, late: 240 }],
    ]);
    markLive([journey(leg)], day, () => due);
    expect(leg.live).toEqual({ late: 240 });
  });

  it('marks nothing when no live trip matches, or the stop is not known', () => {
    const leg = ride(30_000);
    markLive([journey(leg)], day, () => new Map<number, LiveTime>([[1, { time: 31_000, late: 100 }]]));
    expect(leg.live).toBeUndefined();
    const unknown = ride(30_000);
    unknown.from = { name: 'Nowhere', lat: 0, lon: 0 };
    markLive([journey(unknown)], day, () => new Map<number, LiveTime>([[0, { time: 30_240, late: 240 }]]));
    expect(unknown.live).toBeUndefined();
  });

  it('finds the first ride, past a walk', () => {
    const leg = ride(30_000);
    expect(firstRide(journey(leg))).toBe(leg);
  });
});
