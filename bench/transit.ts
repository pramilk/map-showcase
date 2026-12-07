// Times the transit search on a real built timetable: npm run bench:transit -- <path to .bin.gz>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { JourneyPlanner } from '../src/features/transit/domain/journeys';
import { TransitNetwork } from '../src/features/transit/domain/TransitNetwork';
import { TransitReach } from '../src/features/transit/domain/TransitReach';
import { decodeTransitDay, decodeWalkData } from '../src/features/transit/domain/transitFormat';

const [file, walkFile] = process.argv.slice(2);
if (!file) throw new Error('Give the path of a built timetable (.bin.gz), and of the walking file if there is one.');

const time = <T>(label: string, work: () => T): T => {
  const start = performance.now();
  const result = work();
  console.log(`${label}: ${(performance.now() - start).toFixed(1)} ms`);
  return result;
};

const bytes = gunzipSync(readFileSync(file));
const day = time('decode', () =>
  decodeTransitDay(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)),
);
const walkBytes = walkFile ? gunzipSync(readFileSync(walkFile)) : null;
const walk = walkBytes
  ? decodeWalkData(walkBytes.buffer.slice(walkBytes.byteOffset, walkBytes.byteOffset + walkBytes.length))
  : null;
const network = time('network', () => new TransitNetwork(day, walk));
console.log(`${network.departure.length} connections, ${network.walkTo.length} walking links`);
const reach = time('hexagons', () => new TransitReach(network));
console.log(`${reach.hexCount} hexagons`);

// Public places: Pike Place Market, Seattle, and the University of Washington.
const market = { lat: 47.6097, lon: -122.3422 };
const university = { lat: 47.6553, lon: -122.3035 };
const eight = 8 * 3600;
const nine = 9 * 3600;
time('connections by arrival', () => network.byArrival);
for (const [label, query] of [
  ['exact, 45 min', { time: eight, windowMinutes: 0, maxMinutes: 45 }],
  ['typical, 45 min', { time: eight, windowMinutes: 30, maxMinutes: 45 }],
  ['typical, 90 min', { time: eight, windowMinutes: 30, maxMinutes: 90 }],
  ['arrive by, exact, 45 min', { time: nine, arrive: true, windowMinutes: 0, maxMinutes: 45 }],
  ['arrive by, typical, 90 min', { time: nine, arrive: true, windowMinutes: 30, maxMinutes: 90 }],
  ['typical, 90 min, 60 min walks', { time: eight, windowMinutes: 30, maxMinutes: 90, maxWalkSeconds: 3600 }],
] as const) {
  for (let run = 0; run < 3; run++) {
    const result = time(`reach ${label}`, () => reach.reach(query, reach.straightAccess(market)));
    if (run === 2) console.log(`  ${result.q.length} hexagons reached`);
  }
}
const planner = new JourneyPlanner(network);
for (let run = 0; run < 3; run++) {
  const ends = {
    access: network.straightWalk(market, 900),
    egress: network.straightWalk(university, 900),
    walkAll: null,
  };
  const journeys = time('journeys x3', () => planner.plan(ends, eight, 3));
  if (run === 2) {
    for (const journey of journeys) {
      const legs = journey.legs.map((leg) =>
        leg.kind === 'ride' ? `${leg.route} ${leg.from.name} → ${leg.to.name}` : 'walk',
      );
      console.log(`  ${Math.round((journey.arrive - journey.depart) / 60)} min: ${legs.join(', ')}`);
    }
  }
}
for (let run = 0; run < 3; run++) {
  const ends = {
    access: network.straightWalk(market, 900),
    egress: network.straightWalk(university, 900),
    walkAll: null,
  };
  const journeys = time('journeys arriving by 9:00 x3', () => planner.planArriving(ends, nine, 3));
  if (run === 2) {
    for (const journey of journeys) {
      const legs = journey.legs.map((leg) =>
        leg.kind === 'ride' ? `${leg.route} ${leg.from.name} → ${leg.to.name}` : 'walk',
      );
      console.log(
        `  ${Math.round((journey.arrive - journey.depart) / 60)} min, arrive ${journey.arrive / 60}: ${legs.join(', ')}`,
      );
    }
  }
}
