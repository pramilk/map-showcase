import { randomChange } from './randomChange';

/** The final temperature, in seconds of cost: by then only improvements are taken. */
const END_TEMPERATURE = 1;

export interface Annealing {
  steps: number;
  /** A worse order is first accepted readily if it is worse by about this much. */
  startTemperature: number;
  random: () => number;
}

/**
 * Simulated annealing: tries random small changes, always taking better ones and sometimes worse ones, less often as
 * it cools. This lets it leave an order that no single change would improve. Returns the best order seen.
 */
export function annealOrder(
  start: readonly number[],
  cost: (order: readonly number[]) => number,
  { steps, startTemperature, random }: Annealing,
): number[] {
  let order = start.slice();
  let candidate = start.slice();
  let current = cost(order);
  let best = order.slice();
  let bestCost = current;
  const cooling = (END_TEMPERATURE / startTemperature) ** (1 / steps);
  let temperature = startTemperature;

  for (let step = 0; step < steps; step++, temperature *= cooling) {
    randomChange(order, candidate, random);
    const value = cost(candidate);
    if (value > current && random() >= Math.exp((current - value) / temperature)) continue;
    [order, candidate] = [candidate, order];
    current = value;
    if (value < bestCost - 1e-6) {
      best = order.slice();
      bestCost = value;
    }
  }
  return best;
}
