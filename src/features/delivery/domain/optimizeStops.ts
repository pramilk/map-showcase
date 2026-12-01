import { annealOrder } from '../../../shared/optimize/annealOrder';
import { seededRandom } from '../../../shared/optimize/seededRandom';
import { FixedPlaces } from './FixedPlaces';
import { improveOrder } from './improveOrder';
import type { RoutingProblem } from './RoutingProblem';
import { routeCost } from './routeCost';

/** Changes tried, per stop squared, within the limits below. */
const STEPS_PER_PAIR = 800;
const MIN_STEPS = 20_000;
const MAX_STEPS = 1_500_000;
const START_TEMPERATURE = 900;
const SEED = 20261130;

/** Orders made by simple rules, as places to start the search from. */
function startingOrders({ stops, travel }: RoutingProblem, free: readonly number[]): number[][] {
  const left = new Set(free);
  const nearest: number[] = [];
  let at = 0;
  while (left.size > 0) {
    let next = -1;
    let seconds = Number.POSITIVE_INFINITY;
    for (const index of left) {
      const leg = travel[at]![index + 1]?.seconds ?? Number.MAX_SAFE_INTEGER;
      if (leg < seconds) {
        next = index;
        seconds = leg;
      }
    }
    left.delete(next);
    nearest.push(next);
    at = next + 1;
  }
  // Deadlines and priorities first.
  const urgency = (index: number) => {
    const { place, to, priority } = stops[index]!;
    if (place === 'first') return -1;
    if (place === 'last') return Number.MAX_SAFE_INTEGER;
    return to ?? (priority ? 24 * 60 : 48 * 60);
  };
  return [nearest, nearest.toSorted((a, b) => urgency(a) - urgency(b))];
}

/**
 * The visit order with the lowest cost found: simulated annealing, then every small change tried until none helps. It
 * is not proven to be the best order, though on small problems it matches an exhaustive search.
 */
export function optimizeStops(problem: RoutingProblem): number[] {
  const places = new FixedPlaces(problem.stops);
  const cost = (freeOrder: readonly number[]) => routeCost(problem, places.fill(freeOrder));
  if (places.free.length < 2) return places.fill(places.free).slice();

  const start = startingOrders(problem, places.free).reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const annealed = annealOrder(start, cost, {
    steps: Math.min(MAX_STEPS, Math.max(MIN_STEPS, STEPS_PER_PAIR * places.free.length ** 2)),
    startTemperature: START_TEMPERATURE,
    random: seededRandom(SEED),
  });
  return places.fill(improveOrder(annealed, cost).order).slice();
}
