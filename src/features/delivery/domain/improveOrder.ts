/** Runs of up to this many stops are moved elsewhere, either way round. */
const LONGEST_RUN = 3;
const MIN_GAIN = 1e-6;

/** Every way of changing the order a little: move a short run, reverse a stretch, swap two stops. */
function* neighbours(order: readonly number[]): Generator<number[]> {
  const n = order.length;
  for (let length = 1; length <= Math.min(LONGEST_RUN, n - 1); length++) {
    for (let from = 0; from + length <= n; from++) {
      const run = order.slice(from, from + length);
      const rest = [...order.slice(0, from), ...order.slice(from + length)];
      for (let to = 0; to <= rest.length; to++) {
        if (to !== from) yield rest.toSpliced(to, 0, ...run);
        if (length > 1) yield rest.toSpliced(to, 0, ...run.toReversed());
      }
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 2; j < n; j++) {
      // Reversing a stretch of up to three is covered above.
      if (j - i >= LONGEST_RUN) {
        yield [...order.slice(0, i), ...order.slice(i, j + 1).toReversed(), ...order.slice(j + 1)];
      }
      const swapped = order.slice();
      swapped[i] = order[j]!;
      swapped[j] = order[i]!;
      yield swapped;
    }
  }
}

/** Takes any change that lowers the cost until none does. */
export function improveOrder(start: readonly number[], cost: (order: readonly number[]) => number) {
  let order = start.slice();
  let best = cost(order);
  for (let improved = true; improved; ) {
    improved = false;
    for (const candidate of neighbours(order)) {
      const value = cost(candidate);
      if (value < best - MIN_GAIN) {
        order = candidate;
        best = value;
        improved = true;
        break;
      }
    }
  }
  return { order, cost: best };
}
