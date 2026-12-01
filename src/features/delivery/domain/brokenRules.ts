import type { StopRules } from './Stop';

export type RuleKind = 'first' | 'last' | 'place' | 'after';

export interface BrokenRule {
  stop: number;
  rule: RuleKind;
}

/**
 * Calls `report` for each ordering rule the order breaks, with how many steps it is from being kept, which guides the
 * search. A stop given a visit number is not counted against "first" or "last".
 */
export function checkOrder(
  stops: readonly StopRules[],
  order: readonly number[],
  report: (stop: number, rule: RuleKind, steps: number) => void,
): void {
  if (!stops.some((stop) => stop.place !== undefined || stop.after !== undefined)) return;
  const position = new Array<number>(stops.length).fill(-1);
  order.forEach((stop, at) => {
    position[stop] = at;
  });

  let notFirst = 0;
  for (const index of order) {
    const { place } = stops[index]!;
    if (place === 'first') {
      if (notFirst > 0) report(index, 'first', notFirst);
    } else if (typeof place !== 'number') notFirst++;
  }
  let notLast = 0;
  for (let at = order.length - 1; at >= 0; at--) {
    const index = order[at]!;
    const { place } = stops[index]!;
    if (place === 'last') {
      if (notLast > 0) report(index, 'last', notLast);
    } else if (typeof place !== 'number') notLast++;
  }
  for (const index of order) {
    const { place, after } = stops[index]!;
    const at = position[index]!;
    if (typeof place === 'number' && at !== Math.min(place, order.length) - 1) report(index, 'place', 1);
    const earlier = after === undefined ? -1 : position[after]!;
    if (earlier > at) report(index, 'after', 1);
  }
}

export function brokenRules(stops: readonly StopRules[], order: readonly number[]): BrokenRule[] {
  const broken: BrokenRule[] = [];
  checkOrder(stops, order, (stop, rule) => broken.push({ stop, rule }));
  return broken;
}
