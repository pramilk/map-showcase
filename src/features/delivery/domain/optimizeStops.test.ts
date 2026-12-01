import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../shared/optimize/seededRandom';
import { brokenRules } from './brokenRules';
import { optimizeStops } from './optimizeStops';
import type { RoutingProblem } from './RoutingProblem';
import { routeCost } from './routeCost';
import type { StopRules } from './Stop';
import { type Place, testProblem } from './testProblem';

function* permutations(items: readonly number[]): Generator<number[]> {
  if (items.length === 0) yield [];
  for (const [index, item] of items.entries()) {
    for (const rest of permutations(items.toSpliced(index, 1))) yield [item, ...rest];
  }
}

const exhaustiveCost = (problem: RoutingProblem) =>
  Math.min(...[...permutations(problem.stops.map((_, i) => i))].map((order) => routeCost(problem, order)));

const scatter = (count: number, random: () => number): Place[] =>
  Array.from({ length: count }, () => [random() * 8000, random() * 8000]);

describe('optimizeStops', () => {
  const line: Place[] = [
    [0, 0],
    [3000, 0],
    [1000, 0],
    [2000, 0],
  ];

  it('visits stops along the way rather than in the order entered', () => {
    expect(optimizeStops(testProblem(line, undefined, { returnToStart: false }))).toEqual([1, 2, 0]);
  });

  it('serves a priority stop earlier when the extra driving is small, not when it is large', () => {
    const open = { returnToStart: false };
    const near: Place[] = [
      [0, 0],
      [1000, 0],
      [-900, 0],
    ];
    expect(optimizeStops(testProblem(near, [{}, {}], open))[0]).toBe(1);
    expect(optimizeStops(testProblem(near, [{ priority: true }, {}], open))[0]).toBe(0);
    const far: Place[] = [
      [0, 0],
      [60_000, 0],
      [-900, 0],
    ];
    expect(optimizeStops(testProblem(far, [{ priority: true }, {}], open))[0]).toBe(1);
  });

  it('keeps ordering rules even when they cost driving', () => {
    const stops: StopRules[] = [{ place: 'first' }, { after: 2 }, {}];
    const order = optimizeStops(testProblem(line, stops));
    expect(brokenRules(stops, order)).toEqual([]);
    expect(order[0]).toBe(0);
  });

  it('still returns every stop when rules contradict each other', () => {
    const order = optimizeStops(testProblem(line, [{ after: 1 }, { after: 0 }, {}]));
    expect(order.toSorted()).toEqual([0, 1, 2]);
  });

  it('matches an exhaustive search on small problems with every kind of rule', () => {
    const random = seededRandom(7);
    for (let trial = 0; trial < 12; trial++) {
      const stops: StopRules[] = [
        { priority: true },
        { to: 9 * 60 + 25 },
        { from: 9 * 60 + 30 },
        { after: 0 },
        { place: trial % 2 ? 'last' : 3 },
        {},
        {},
      ];
      const problem = testProblem(scatter(8, random), stops, { returnToStart: trial % 3 > 0 });
      expect(routeCost(problem, optimizeStops(problem))).toBeCloseTo(exhaustiveCost(problem), 3);
    }
  });

  it('gives the same answer every time', () => {
    const problem = testProblem(scatter(15, seededRandom(3)));
    expect(optimizeStops(problem)).toEqual(optimizeStops(problem));
  });
});
