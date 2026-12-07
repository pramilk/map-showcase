import { describe, expect, it } from 'vitest';
import { gtfsToDay } from '../build/gtfsToDay';
import { sampleFeed } from '../testing/sampleFeed';
import { ConnectionScan, UNREACHED, Via } from './ConnectionScan';
import { HexGrid, hexKey, hexOfKey } from './hexGrid';
import { JourneyPlanner, type RideLeg, type Stop } from './journeys';
import { journeyText } from './journeyText';
import { ReverseConnectionScan, TOO_LATE } from './ReverseConnectionScan';
import { type Direction, directionFrom, placeAlong, routeTimetable, stopIndex } from './routeTimetable';
import { StopDepartures } from './stopDepartures';
import { TransitNetwork } from './TransitNetwork';
import { TransitReach } from './TransitReach';
import { LocalPlane, MAX_END_WALK_SECONDS, PointGrid, walkSeconds } from './walking';

const network = new TransitNetwork(gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209' }));
const stop = (name: string) => network.day.stopNames.indexOf(name);
const place = (name: string) => ({ lat: network.stopLat(stop(name)), lon: network.stopLon(stop(name)) });
const at = (clock: string) => {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return h * 3600 + m * 60;
};
/** Straight-line walks at each end, as when no street network is to hand. */
const access = (name: string) => network.straightWalk(place(name), MAX_END_WALK_SECONDS);
const ends = (from: string, to: string) => {
  const a = place(from);
  const b = place(to);
  const metres = Math.hypot(
    network.plane.x(a.lon) - network.plane.x(b.lon),
    network.plane.y(a.lat) - network.plane.y(b.lat),
  );
  return { access: access(from), egress: access(to), walkAll: walkSeconds(metres) };
};
const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}`;

describe('walking at another pace', () => {
  it('times every walk at the pace, reaching the same stops', () => {
    const slow = new TransitNetwork(network.day, null, 1.5);
    const usual = network.straightWalk(place('Alpha'), MAX_END_WALK_SECONDS);
    const slower = slow.straightWalk(place('Alpha'), MAX_END_WALK_SECONDS);
    expect(slower.index).toEqual(usual.index);
    expect(slower.seconds).toEqual(usual.seconds.map((seconds) => Math.round(seconds * 1.5)));
    expect([...slow.walkTime]).toEqual([...network.walkTime].map((seconds) => Math.round(seconds * 1.5)));
    // The usual pace leaves the times as they were, without copying them.
    expect(new TransitNetwork(network.day, null, 1).walkTime).toEqual(network.walkTime);
  });
});

describe('the network', () => {
  it('lists every hop in the order it leaves, with late trips also run the morning before', () => {
    expect([...network.departure].map(clock)).toEqual([
      '01:00',
      '08:00',
      '08:03',
      '08:05',
      '08:08',
      '08:20',
      '08:26',
      '25:00',
    ]);
    expect(network.firstAfter(at('08:04'))).toBe(3);
  });

  it('links stops close enough to change on foot, not those a kilometre apart', () => {
    const b = stop('Bravo');
    const walks = [...network.walkTo.subarray(network.walkStart[b], network.walkStart[b + 1])];
    expect(walks).toEqual([]);
  });

  it('finds points near a place in a grid of cells', () => {
    const grid = new PointGrid(Float64Array.from([0, 100, 1000]), Float64Array.from([0, 0, 0]), 50);
    const found: number[] = [];
    grid.near(10, 0, 150, (index) => found.push(index));
    expect(found.sort()).toEqual([0, 1]);
  });
});

describe('scanning connections', () => {
  const scan = new ConnectionScan(network);

  it('rides on, changes with two minutes to spare, and leaves unreached what it cannot get to in time', () => {
    scan.scan(access('Alpha'), at('07:58'), at('09:00'));
    expect(clock(scan.arrival[stop('Charlie')]!)).toBe('08:10');
    expect(clock(scan.arrival[stop('Echo')]!)).toBe('08:12');
    expect(scan.via[stop('Echo')]).toBe(Via.Ride);
    expect(scan.arrival[stop('Delta')]).toBe(UNREACHED);
  });

  it('misses a change with less than two minutes', () => {
    // Leaving after the 8:00, the 8:20 reaches Bravo at 8:25, after the cross bus has gone.
    scan.scan(access('Alpha'), at('08:01'), at('09:00'));
    expect(clock(scan.arrival[stop('Bravo')]!)).toBe('08:25');
    expect(scan.arrival[stop('Echo')]).toBe(UNREACHED);
  });
});

describe('scanning connections backwards', () => {
  const scan = new ReverseConnectionScan(network);

  it('lists connections in the order they arrive', () => {
    const arrivals = [...network.byArrival].map((c) => network.arrival[c]!);
    expect(arrivals).toEqual([...arrivals].sort((a, b) => a - b));
    expect(network.arrivingBy(at('08:10'))).toBe(arrivals.filter((time) => time <= at('08:10')).length);
  });

  it('finds the latest time to leave each stop, changing with two minutes to spare', () => {
    scan.scan(access('Echo'), at('08:12'), at('07:00'));
    expect(clock(scan.departure[stop('Alpha')]!)).toBe('08:00');
    expect(clock(scan.departure[stop('Delta')]!)).toBe('08:03');
    expect(scan.via[stop('Alpha')]).toBe(Via.Ride);
  });

  it('leaves unreached a stop from which the end cannot be reached in time', () => {
    scan.scan(access('Echo'), at('08:11'), at('07:00'));
    expect(scan.departure[stop('Alpha')]).toBe(TOO_LATE);
    expect(scan.departure[stop('Delta')]).toBe(TOO_LATE);
  });
});

describe('journeys', () => {
  const planner = new JourneyPlanner(network);

  it('plans a change between two buses, leaving home just in time', () => {
    const [journey] = planner.plan(ends('Alpha', 'Echo'), at('07:50'), 1);
    const rides = journey?.legs.filter((leg): leg is RideLeg => leg.kind === 'ride') ?? [];
    expect(
      rides.map((ride) => [ride.route, ride.from.name, ride.to.name, clock(ride.depart), clock(ride.arrive)]),
    ).toEqual([
      ['1', 'Alpha', 'Bravo', '08:00', '08:05'],
      ['2', 'Bravo', 'Echo', '08:08', '08:12'],
    ]);
    expect(clock(journey?.depart ?? 0)).toBe('08:00');
    expect(rides[1]?.headsign).toBe('Echo');
    expect(rides[0]?.path).toEqual([
      [0, 0],
      [0.01, 0],
    ]);
  });

  it('offers later departures as further options', () => {
    const journeys = planner.plan(ends('Alpha', 'Charlie'), at('07:50'), 3);
    expect(journeys.map((journey) => clock(journey.depart))).toEqual(['08:00', '08:20']);
  });

  it('finds a late ferry after midnight', () => {
    const [journey] = planner.plan(ends('Charlie', 'Pier'), at('00:55'), 1);
    expect(journey?.legs.map((leg) => leg.kind)).toEqual(['ride']);
    expect(clock(journey?.arrive ?? 0)).toBe('01:05');
  });

  it('arrives by a time, leaving as late as it can', () => {
    const [journey, ...rest] = planner.planArriving(ends('Alpha', 'Echo'), at('08:15'), 3);
    const rides = journey?.legs.filter((leg): leg is RideLeg => leg.kind === 'ride') ?? [];
    expect(rides.map((ride) => [ride.route, ride.from.name, ride.to.name])).toEqual([
      ['1', 'Alpha', 'Bravo'],
      ['2', 'Bravo', 'Echo'],
    ]);
    expect([clock(journey?.depart ?? 0), clock(journey?.arrive ?? 0)]).toEqual(['08:00', '08:12']);
    expect(rest).toEqual([]);
  });

  it('offers earlier arrivals as further options, in the order they leave', () => {
    const journeys = planner.planArriving(ends('Alpha', 'Charlie'), at('08:35'), 3);
    expect(journeys.map((journey) => [clock(journey.depart), clock(journey.arrive)])).toEqual([
      ['08:00', '08:10'],
      ['08:20', '08:30'],
    ]);
  });

  it('walks to arrive by a time when no ride leaves later', () => {
    const journeys = planner.planArriving(ends('Alpha', 'Bravo'), at('12:00'), 3);
    // The walk leaves last: any ride found has to leave earlier.
    expect(journeys[journeys.length - 1]?.legs).toEqual([
      { kind: 'walk', from: null, to: null, depart: at('12:00') - walkSeconds(1113.2), arrive: at('12:00') },
    ]);
  });

  it('leaves the walk out when it is too far, and when every ride is quicker', () => {
    const far = planner.planArriving({ ...ends('Alpha', 'Echo'), walkAll: 3 * 3600 }, at('08:15'), 3);
    expect(far.every((journey) => journey.legs.some((leg) => leg.kind === 'ride'))).toBe(true);
    const slow = planner.plan({ ...ends('Alpha', 'Echo'), walkAll: 50 * 60 }, at('07:50'), 3);
    expect(slow.every((journey) => journey.legs.some((leg) => leg.kind === 'ride'))).toBe(true);
  });

  it('finds nothing arriving before the first bus', () => {
    expect(planner.planArriving({ ...ends('Alpha', 'Echo'), walkAll: null }, at('07:00'), 3)).toEqual([]);
  });

  it('offers the walk first when it is quicker than the ride, with the rides after it', () => {
    const journeys = planner.plan({ ...ends('Alpha', 'Echo'), walkAll: 5 * 60 }, at('07:50'), 3);
    expect(journeys[0]?.legs.map((leg) => leg.kind)).toEqual(['walk']);
    expect(journeys.length).toBeGreaterThan(1);
  });

  it('walks when no ride is quicker', () => {
    const [journey] = planner.plan(ends('Alpha', 'Bravo'), at('12:00'), 3);
    expect(journey?.legs).toEqual([
      { kind: 'walk', from: null, to: null, depart: at('12:00'), arrive: at('12:00') + walkSeconds(1113.2) },
    ]);
  });
});

describe('the hexagon grid', () => {
  const grid = new HexGrid(new LocalPlane(0), 230);

  it('puts a point in the hexagon whose centre is nearest', () => {
    expect(grid.at(0, 0)).toEqual({ q: 0, r: 0 });
    expect(grid.at(grid.centreX(3, -2), grid.centreY(-2))).toEqual({ q: 3, r: -2 });
    expect(grid.at(grid.spacing * 0.49, 0)).toEqual({ q: 0, r: 0 });
    expect(grid.at(grid.spacing * 0.51, 0)).toEqual({ q: 1, r: 0 });
  });

  it('gives six corners, closed', () => {
    const ring = grid.ring(0, 0);
    expect(ring).toHaveLength(7);
    expect(ring[0]).toEqual(ring[6]);
  });

  it('packs a hexagon into one number and back', () => {
    expect(hexOfKey(hexKey(-12, 345))).toEqual({ q: -12, r: 345 });
  });
});

describe('reach', () => {
  const reach = new TransitReach(network);
  const minutesAt = (result: ReturnType<TransitReach['reach']>, name: string) => {
    const home = reach.grid.at(network.stopX[stop(name)]!, network.stopY[stop(name)]!);
    for (let i = 0; i < result.q.length; i++) {
      if (result.q[i] === home.q && result.r[i] === home.r) return Math.round(result.typical[i]! / 60);
    }
    return null;
  };

  it('times each hexagon by the quickest way there, within the limit', () => {
    const result = reach.reach(
      { time: at('08:00'), windowMinutes: 0, maxMinutes: 15 },
      reach.straightAccess(place('Alpha')),
    );
    expect(result.samples).toBe(1);
    expect(minutesAt(result, 'Alpha')).toBe(0);
    expect(minutesAt(result, 'Echo')).toBeGreaterThanOrEqual(12);
    expect(minutesAt(result, 'Echo')).toBeLessThanOrEqual(14);
    expect(minutesAt(result, 'Delta')).toBeNull();
  });

  it('says which routes reach each hexagon', () => {
    const result = reach.reach(
      { time: at('07:58'), windowMinutes: 0, maxMinutes: 20 },
      reach.straightAccess(place('Alpha')),
    );
    const home = reach.grid.at(network.stopX[stop('Echo')]!, network.stopY[stop('Echo')]!);
    const i = Array.from(result.q).findIndex((q, n) => q === home.q && result.r[n] === home.r);
    // Route 1 (number 0), then route 2 (number 1).
    expect(result.via[i]).toBe('0>1');
    const alpha = reach.grid.at(network.stopX[stop('Alpha')]!, network.stopY[stop('Alpha')]!);
    const j = Array.from(result.q).findIndex((q, n) => q === alpha.q && result.r[n] === alpha.r);
    expect(result.via[j]).toBe('');
  });

  it('takes the median over a window, which is slower than a lucky start', () => {
    const lucky = reach.reach(
      { time: at('08:00'), windowMinutes: 0, maxMinutes: 30 },
      reach.straightAccess(place('Alpha')),
    );
    const typical = reach.reach(
      { time: at('08:00'), windowMinutes: 30, maxMinutes: 30 },
      reach.straightAccess(place('Alpha')),
    );
    expect(typical.samples).toBe(15);
    expect(minutesAt(typical, 'Charlie')).toBeGreaterThan(minutesAt(lucky, 'Charlie') ?? 0);
    expect(
      typical.best.every((best, i) => best <= typical.typical[i]! && typical.typical[i]! <= typical.worst[i]!),
    ).toBe(true);
  });

  it('maps where you can start from to be somewhere by a time', () => {
    const result = reach.reach(
      { time: at('08:12'), arrive: true, windowMinutes: 0, maxMinutes: 15 },
      reach.straightAccess(place('Echo')),
    );
    expect(minutesAt(result, 'Echo')).toBeLessThanOrEqual(3);
    expect(minutesAt(result, 'Delta')).toBeGreaterThanOrEqual(9);
    expect(minutesAt(result, 'Delta')).toBeLessThanOrEqual(11);
    expect(minutesAt(result, 'Alpha')).toBeGreaterThanOrEqual(12);
    expect(minutesAt(result, 'Alpha')).toBeLessThanOrEqual(14);
    expect(minutesAt(result, 'Charlie')).toBeNull();
    const alpha = reach.grid.at(network.stopX[stop('Alpha')]!, network.stopY[stop('Alpha')]!);
    const i = Array.from(result.q).findIndex((q, n) => q === alpha.q && result.r[n] === alpha.r);
    // Route 1 (number 0), then route 2 (number 1), in the order ridden.
    expect(result.via[i]).toBe('0>1');
    expect(result.sampleTime.every((time) => time === at('08:12'))).toBe(true);
  });

  it('samples the window back from the time to arrive by', () => {
    const typical = reach.reach(
      { time: at('08:30'), arrive: true, windowMinutes: 30, maxMinutes: 30 },
      reach.straightAccess(place('Charlie')),
    );
    expect(Math.min(...typical.sampleTime)).toBeGreaterThan(at('08:00'));
    expect(Math.max(...typical.sampleTime)).toBeLessThanOrEqual(at('08:30'));
  });

  it('keeps each walk to and from a stop within the longest walk asked for', () => {
    const query = { time: at('07:58'), windowMinutes: 0, maxMinutes: 30 };
    const all = reach.reach(query, reach.straightAccess(place('Alpha')));
    const short = reach.reach({ ...query, maxWalkSeconds: 120 }, reach.straightAccess(place('Alpha')));
    const byTransit = (result: typeof all) => result.via.filter((via) => via !== '').length;
    expect(byTransit(short)).toBeLessThan(byTransit(all));
    // Starting too far from any stop, only the walk the whole way is left.
    const none = reach.reach({ ...query, maxWalkSeconds: 0 }, reach.straightAccess({ lat: 0.002, lon: 0.002 }));
    expect([...none.via].every((via) => via === '')).toBe(true);
  });

  it('walks on past the walks built from each stop, hexagon to hexagon, for a longer last walk', () => {
    const query = { time: at('07:58'), windowMinutes: 0, maxMinutes: 30 };
    const usual = reach.reach(query, reach.straightAccess(place('Alpha')));
    const long = reach.reach({ ...query, maxWalkSeconds: 3600 }, reach.straightAccess(place('Alpha')));
    // Delta is more than 15 minutes' walk from every stop reached; no bus goes there.
    expect(minutesAt(usual, 'Delta')).toBeNull();
    expect(minutesAt(long, 'Delta')).toBeLessThanOrEqual(30);
    // Nothing reached before is reached later.
    const before = new Map(Array.from(usual.q, (q, i) => [`${q},${usual.r[i]}`, usual.typical[i]!]));
    Array.from(long.q).forEach((q, i) => {
      const was = before.get(`${q},${long.r[i]}`);
      if (was !== undefined) expect(long.typical[i]).toBeLessThanOrEqual(was);
    });
    // A shorter longest walk reaches no more, and no sooner.
    const twenty = reach.reach({ ...query, maxWalkSeconds: 20 * 60 }, reach.straightAccess(place('Alpha')));
    expect(twenty.q.length).toBeLessThanOrEqual(long.q.length);
    expect(minutesAt(twenty, 'Delta')).toBeGreaterThanOrEqual(minutesAt(long, 'Delta') ?? 0);
  });

  it('stops when told to', () => {
    const controller = new AbortController();
    controller.abort();
    expect(() =>
      reach.reach(
        { time: 0, windowMinutes: 30, maxMinutes: 30 },
        reach.straightAccess(place('Alpha')),
        controller.signal,
      ),
    ).toThrow();
  });
});

describe('route timetables', () => {
  it('lists each direction with its stops and every trip from each, in order', () => {
    const route = network.day.routes.findIndex((each) => each.name === '1');
    const timetable = routeTimetable(network.day, route);
    expect(timetable?.route).toMatchObject({
      name: '1',
      description: 'Alpha – Charlie',
      vehicle: 'bus',
      agency: 'Sample Transit',
    });
    const [direction] = timetable?.directions ?? [];
    expect(direction?.headsign).toBe('Charlie');
    expect(direction?.stops.map((each) => each.name)).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect(direction?.trips.map((trip) => trip.map(clock))).toEqual([
      ['08:00', '08:05', '08:10'],
      ['08:20', '08:26', '08:30'],
    ]);
    expect(routeTimetable(network.day, 99)).toBeNull();
  });

  it('places a vehicle between the two stops it is between, and not at all when it is far off', () => {
    const stops = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 0.01 },
      { lat: 0.01, lon: 0.01 },
    ];
    expect(placeAlong(stops, 0.0001, 0.0025)).toEqual({ after: 0, share: expect.closeTo(0.25, 2) });
    expect(placeAlong(stops, 0.008, 0.01)).toEqual({ after: 1, share: expect.closeTo(0.8, 2) });
    expect(placeAlong(stops, 0.05, 0.05)).toBeNull();
  });

  it('shows a stop the direction that leaves it, not one that ends there', () => {
    const stop = (name: string, lat: number) => ({ name, lat, lon: -122 });
    const [a, b, c] = [stop('A', 47.1), stop('B', 47.2), stop('C', 47.3)];
    const direction = (stops: Stop[]) => ({ headsign: '', stops, trips: [], path: [], variants: 0 });
    const timetable = {
      route: { name: '1', description: '', vehicle: 'bus' as const, color: '', textColor: '', agency: '' },
      directions: [direction([a, b, c]), direction([c, b, a])],
    };
    expect(directionFrom(timetable, b)).toBe(0);
    expect(directionFrom(timetable, c)).toBe(1);
    expect(directionFrom(timetable, a)).toBe(0);
    expect(directionFrom(timetable, stop('Elsewhere', 40))).toBe(0);
    expect(stopIndex(timetable.directions[1] as Direction, a)).toBe(2);
  });
});

describe('what leaves a stop', () => {
  const departures = new StopDepartures(network.day);

  it('lists each route and direction with its next departures, soonest first', () => {
    const bravo = departures.at(stop('Bravo'), at('08:00'));
    expect(bravo.name).toBe('Bravo');
    expect(bravo.lines.map(({ headsign, times }) => [headsign, times.map(clock)])).toEqual([
      ['Charlie', ['08:05', '08:26']],
      ['Echo', ['08:08']],
    ]);
    expect(departures.at(stop('Bravo'), at('08:10')).lines.map(({ times }) => times.map(clock))).toEqual([['08:26']]);
  });

  it('lists nothing leaving the end of a line', () => {
    expect(departures.at(stop('Echo'), 0).lines).toEqual([]);
  });
});

describe('directions as text', () => {
  it('writes each step with its time', () => {
    const [journey] = new JourneyPlanner(network).plan(ends('Alpha', 'Echo'), at('07:50'), 1);
    expect(journey && journeyText(journey, 'Home', null).split('\n')).toEqual([
      'Home to B: 8:00 am to 8:12 am, 12 min',
      '8:00 am 1 towards Charlie from Alpha, 1 stop to Bravo (8:05 am)',
      '8:08 am 2 towards Echo from Bravo, 1 stop to Echo (8:12 am)',
      '8:12 am Arrive',
    ]);
  });
});
