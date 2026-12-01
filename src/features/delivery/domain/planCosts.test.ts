import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './DeliverySettings';
import { planCosts } from './planCosts';
import { planDelivery } from './planDelivery';
import { testProblem } from './testProblem';

// Stops 1 km east and 900 m west of the start.
const { travel } = testProblem([
  [0, 0],
  [1000, 0],
  [-900, 0],
]);
const settings = { ...DEFAULT_SETTINGS, returnToStart: false };

const costs = (stops: Parameters<typeof planCosts>[0]) =>
  planCosts(stops, travel, settings, new Map(), planDelivery(stops, travel, settings));

describe('planCosts', () => {
  it('says what a priority adds and how much earlier it gets the stop served', () => {
    // West first takes 90 s + 190 s of driving, reaching the other stop after 90 + 300 + 190 = 580 s.
    // Serving the priority first takes 100 s + 190 s, and reaches it after 100 s.
    const { priority, rules } = costs([{ priority: true }, {}]);
    expect(priority).toEqual({ driveSeconds: 10, finishSeconds: 10, earlierSeconds: 480 });
    expect(rules).toEqual({ driveSeconds: 10, finishSeconds: 10 });
  });

  it('compares a hand-set order with the best one', () => {
    const own = { ...settings, keepOrder: true };
    // East first, as listed, is 10 s longer than west first.
    const { ownOrder } = planCosts([{}, {}], travel, own, new Map(), planDelivery([{}, {}], travel, own));
    expect(ownOrder).toEqual({ driveSeconds: 10, finishSeconds: 10 });
  });

  it('reports other rules without a priority figure, and nothing when there are no rules', () => {
    expect(costs([{ place: 'first' }, {}])).toEqual({ rules: { driveSeconds: 10, finishSeconds: 10 }, priority: null });
    expect(costs([{}, {}])).toEqual({ rules: null, priority: null });
  });
});
