// Times the stop optimizer on random stops. Usage: npm run bench:optimize -- <stops>
import { optimizeStops } from '../src/features/delivery/domain/optimizeStops';
import { seededRandom } from '../src/features/delivery/domain/seededRandom';
import { testProblem } from '../src/features/delivery/domain/testProblem';
import { walkRoute } from '../src/features/delivery/domain/walkRoute';

const count = Number(process.argv[2] ?? 50);
const random = seededRandom(1);
const places = Array.from({ length: count + 1 }, () => [random() * 15_000, random() * 15_000] as const);
const rules = places.slice(1).map((_, i) => (i % 10 === 0 ? { priority: true } : i % 7 === 0 ? { to: 15 * 60 } : {}));
const problem = testProblem(places, rules);

const started = performance.now();
const order = optimizeStops(problem);
const seconds = ((performance.now() - started) / 1000).toFixed(1);
const { driveSeconds, lateStops } = walkRoute(problem, order);
console.log(`${count} stops: ${seconds} s, driving ${Math.round(driveSeconds / 60)} min, ${lateStops} late`);
