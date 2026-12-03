import { describe, expect, it } from 'vitest';
import { gtfsToDay } from '../build/gtfsToDay';
import { sampleFeed } from '../testing/sampleFeed';
import { RealtimeFormatError, readRealtimeFeed } from './gtfsRealtime';
import { LiveMatch, localSeconds } from './liveMatch';
import { StopDepartures } from './stopDepartures';

// A protocol buffer written by hand, as an agency's feed would send it.
function varint(value: number): number[] {
  let n = BigInt.asUintN(64, BigInt(value));
  const bytes: number[] = [];
  do {
    const byte = Number(n & 0x7fn);
    n >>= 7n;
    bytes.push(n > 0n ? byte | 0x80 : byte);
  } while (n > 0n);
  return bytes;
}
const field = (number: number, value: number) => [...varint(number * 8), ...varint(value)];
const message = (number: number, body: number[]) => [...varint(number * 8 + 2), ...varint(body.length), ...body];
const text = (number: number, value: string) => message(number, [...new TextEncoder().encode(value)]);
function float(number: number, value: number): number[] {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setFloat32(0, value, true);
  return [...varint(number * 8 + 5), ...bytes];
}

const day = gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209' });
const stop = (name: string) => day.stopNames.indexOf(name);
const clock = (h: number, m: number) => h * 3600 + m * 60;
/** Now: 8:04 in the morning. */
const NOW_LOCAL = clock(8, 4);
const NOW_EPOCH = 1_800_000_000;
const epochAt = (local: number) => NOW_EPOCH + (local - NOW_LOCAL);

const tripDescriptor = (trip: string, route: string, cancelled = false) =>
  message(1, [...text(1, trip), ...text(5, route), ...(cancelled ? field(4, 3) : [])]);

const feed = new Uint8Array([
  ...message(1, [...text(1, '2.0'), ...field(3, NOW_EPOCH)]),
  // t1 left Alpha two minutes late; nothing is said yet of Bravo.
  ...message(2, [
    ...text(1, 'e1'),
    ...message(3, [
      ...tripDescriptor('t1', 'R1'),
      ...message(2, [...field(1, 1), ...message(3, field(2, epochAt(clock(8, 2)))), ...text(4, 'A')]),
    ]),
  ]),
  // t3 is a minute early at Bravo.
  ...message(2, [
    ...text(1, 'e2'),
    ...message(3, [
      ...tripDescriptor('t3', 'R2'),
      ...message(2, [...field(1, 2), ...message(3, field(1, -60)), ...text(4, 'B')]),
    ]),
  ]),
  // t2 will not run.
  ...message(2, [...text(1, 'e3'), ...message(3, tripDescriptor('t2', 'R1', true))]),
  // A bus on t3, heard from half a minute ago, and one with no place.
  ...message(2, [
    ...text(1, 'v1'),
    ...message(4, [
      ...tripDescriptor('t3', 'R2'),
      ...message(2, [...float(1, 0.005), ...float(2, 0.01)]),
      ...field(5, NOW_EPOCH - 30),
      ...message(8, [...text(1, 'id-9'), ...text(2, '4345')]),
    ]),
  ]),
  ...message(2, [
    ...text(1, 'v2'),
    ...message(4, [...tripDescriptor('t1', 'R1'), ...message(2, [...float(1, 0), ...float(2, 0)])]),
  ]),
]);

describe('reading a live feed', () => {
  it('reads trips, their stops and vehicles, and skips what it does not use', () => {
    const live = readRealtimeFeed(feed);
    expect(live.timestamp).toBe(NOW_EPOCH);
    expect(live.trips.map((trip) => [trip.tripId, trip.routeId, trip.cancelled])).toEqual([
      ['t1', 'R1', false],
      ['t3', 'R2', false],
      ['t2', 'R1', true],
    ]);
    expect(live.trips[0]?.stops).toEqual([
      { stopId: 'A', sequence: 1, time: epochAt(clock(8, 2)), delay: null, skipped: false },
    ]);
    expect(live.trips[1]?.stops[0]).toMatchObject({ stopId: 'B', delay: -60, time: 0 });
    expect(live.vehicles).toHaveLength(1);
    expect(live.vehicles[0]).toMatchObject({ tripId: 't3', label: '4345', timestamp: NOW_EPOCH - 30 });
    expect(live.vehicles[0]?.lat).toBeCloseTo(0.005, 5);
  });

  it('says so when a feed is cut short', () => {
    expect(() => readRealtimeFeed(feed.subarray(0, 40))).toThrow(RealtimeFormatError);
  });
});

describe('matching live data to the timetable', () => {
  const live = [{ feed: 'sample', live: readRealtimeFeed(feed) }];
  const match = new LiveMatch(day);

  it('carries a delay on to later stops, and drops cancelled trips', () => {
    const due = match.at(stop('Bravo'), live, NOW_EPOCH, NOW_LOCAL);
    const t1 = day.tripIds.indexOf('sample:t1');
    const t2 = day.tripIds.indexOf('sample:t2');
    const t3 = day.tripIds.indexOf('sample:t3');
    // t1 leaves Bravo at 8:05, two minutes late; t3 at 8:08, a minute early.
    expect(due.get(t1)).toEqual({ time: clock(8, 7), late: 120 });
    expect(due.get(t3)).toEqual({ time: clock(8, 7), late: -60 });
    expect(due.get(t2)).toBe('gone');
  });

  it('counts a trip as gone from a stop it has passed', () => {
    const passed = readRealtimeFeed(
      new Uint8Array(
        message(2, [
          ...text(1, 'e'),
          ...message(3, [...tripDescriptor('t1', 'R1'), ...message(2, [...message(3, field(1, 0)), ...text(4, 'C')])]),
        ]),
      ),
    );
    const due = match.at(stop('Bravo'), [{ feed: 'sample', live: passed }], NOW_EPOCH, NOW_LOCAL);
    expect(due.get(day.tripIds.indexOf('sample:t1'))).toBe('gone');
  });

  it('lists what leaves a stop by when it is now due', () => {
    const due = match.at(stop('Bravo'), live, NOW_EPOCH, NOW_LOCAL);
    const { lines } = new StopDepartures(day).at(stop('Bravo'), NOW_LOCAL, 3, due);
    expect(lines.map(({ headsign, times, late }) => [headsign, times, late])).toEqual([
      ['Charlie', [clock(8, 7)], [120]],
      ['Echo', [clock(8, 7)], [-60]],
    ]);
  });

  it('puts each vehicle on its route, going where its trip goes, and heading its way', () => {
    const route = day.tripRoute[day.tripIds.indexOf('sample:t3')] as number;
    const [vehicle] = match.vehicles(live, NOW_EPOCH);
    expect(vehicle).toMatchObject({ route, headsign: 'Echo', age: 30 });
    // Between Delta and Bravo, going south.
    expect(vehicle?.bearing).toBeCloseTo(180, 5);
    // Only those of the routes and ways asked for.
    expect(match.vehicles(live, NOW_EPOCH, (each, headsign) => each === route && headsign === 'Echo')).toHaveLength(1);
    expect(match.vehicles(live, NOW_EPOCH, (each, headsign) => each === route && headsign === 'Delta')).toEqual([]);
  });

  it('tells times after midnight as the day before does', () => {
    expect(localSeconds(NOW_EPOCH + 60, NOW_EPOCH, 300, clock(25, 0))).toBe(86_400 + 360);
    expect(localSeconds(NOW_EPOCH + 60, NOW_EPOCH, clock(8, 0), clock(8, 1))).toBe(clock(8, 1));
  });
});
