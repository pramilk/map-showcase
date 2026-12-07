import { describe, expect, it } from 'vitest';
import { gtfsToDay } from '../build/gtfsToDay';
import { sampleFeed } from '../testing/sampleFeed';
import { type FareTable, formatFare, journeyFare, parseFareTable } from './fares';
import { JourneyPlanner, type RideLeg } from './journeys';
import { TransitNetwork } from './TransitNetwork';
import { MAX_END_WALK_SECONDS } from './walking';

const day = gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209' });
const network = new TransitNetwork(day);
const near = (name: string) => {
  const i = day.stopNames.indexOf(name);
  return network.straightWalk({ lat: network.stopLat(i), lon: network.stopLon(i) }, MAX_END_WALK_SECONDS);
};
const trip = () => {
  const ends = { access: near('Alpha'), egress: near('Echo'), walkAll: null };
  const [journey] = new JourneyPlanner(network).plan(ends, 7 * 3600 + 50 * 60, 1);
  if (!journey) throw new Error('no journey');
  return journey;
};
const [bus1, bus2] = day.routeIds;
const table = (overrides: Partial<FareTable> = {}): FareTable => ({
  currency: 'USD',
  transferMinutes: 120,
  routes: {
    [bus1 ?? '']: { adult: 2, youth: 0, reduced: 1 },
    [bus2 ?? '']: { adult: 3, youth: 0, reduced: 1 },
  },
  pairs: {},
  zoneOf: {},
  services: [],
  links: [],
  ...overrides,
});

describe('what a trip costs', () => {
  it('pays only the difference to a dearer second ride within the transfer time', () => {
    const fare = journeyFare(table(), day, trip());
    expect(fare).toEqual({ amounts: { adult: 3, youth: 0, reduced: 1 }, complete: true });
  });

  it('pays again for a ride after the transfer time', () => {
    const journey = trip();
    const late = {
      ...journey,
      legs: journey.legs.map((leg) =>
        leg.kind === 'ride' && leg.route === '2' ? { ...leg, depart: leg.depart + 3 * 3600 } : leg,
      ),
    };
    expect(journeyFare(table(), day, late).amounts.adult).toBe(5);
  });

  it('leaves out a ride it has no fare for, and says so', () => {
    const fare = journeyFare(table({ routes: { [bus1 ?? '']: { adult: 2, youth: 0, reduced: 1 } } }), day, trip());
    expect(fare).toEqual({ amounts: { adult: 2, youth: 0, reduced: 1 }, complete: false });
  });

  it('prices a ride whose fare depends on the stops by the zones of its two ends, either way round', () => {
    const journey = trip();
    const ride = journey.legs.find((leg): leg is RideLeg => leg.kind === 'ride') as RideLeg;
    const zoned = table({
      routes: { [bus1 ?? '']: { adult: null, youth: 0, reduced: 1, zones: 'z' } },
      pairs: { 'z|B|A': 4.25 },
      zoneOf: { [ride.from.id ?? '']: 'A', [ride.to.id ?? '']: 'B' },
    });
    const one = { ...journey, legs: [ride] };
    expect(journeyFare(zoned, day, one).amounts.adult).toBe(4.25);
    expect(journeyFare({ ...zoned, zoneOf: {} }, day, one).complete).toBe(false);
  });
});

describe('fare tables', () => {
  it('reads a table from JSON, and refuses what is not one', () => {
    expect(parseFareTable(JSON.parse(JSON.stringify(table())))).toEqual(table());
    expect(parseFareTable({ currency: 'USD' })).toBeNull();
    expect(parseFareTable(null)).toBeNull();
  });

  it('writes a fare', () => {
    expect(formatFare(3, 'USD')).toBe('$3.00');
    expect(formatFare(0, 'USD')).toBe('Free');
  });
});
