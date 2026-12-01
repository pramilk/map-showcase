import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './DeliverySettings';
import { planDelivery } from './planDelivery';
import { testProblem } from './testProblem';

// Stops at 3, 1 and 2 km east of the start.
const { travel } = testProblem([
  [0, 0],
  [3000, 0],
  [1000, 0],
  [2000, 0],
]);
const oneWay = { ...DEFAULT_SETTINGS, returnToStart: false };

describe('planDelivery', () => {
  it('orders the stops and gives the places driven', () => {
    const plan = planDelivery([{}, {}, {}], travel, oneWay);
    expect(plan.visits.map((visit) => visit.stop)).toEqual([1, 2, 0]);
    expect(plan.path).toEqual([0, 2, 3, 1]);
    expect(plan.rulesCost).toBeNull();
    expect(planDelivery([{}, {}, {}], travel, DEFAULT_SETTINGS).path.at(-1)).toBe(0);
  });

  it('says what the rules cost', () => {
    const plan = planDelivery([{ place: 'first' }, {}, {}], travel, oneWay);
    expect(plan.visits[0]?.stop).toBe(0);
    // 3 km out and 2 km back instead of 3 km straight.
    expect(plan.rulesCost).toEqual({ driveSeconds: 200, finishSeconds: 200 });
  });

  it('leaves out stops that cannot be served, keeping the others’ rules', () => {
    const blocked = travel.map((row) => row.slice());
    blocked[2]![0] = null;
    const plan = planDelivery([{ after: 2 }, {}, {}], blocked, oneWay);
    expect(plan.leftOut).toEqual([{ stop: 1, reason: 'noWay' }]);
    expect(plan.visits.map((visit) => visit.stop)).toEqual([2, 0]);
    expect(plan.broken).toEqual([]);
    const excluded = planDelivery([{}, {}, { after: 1 }], travel, oneWay, new Map([[1, 'tooFar']]));
    expect(excluded.leftOut).toEqual([{ stop: 1, reason: 'tooFar' }]);
    expect(excluded.visits.map((visit) => visit.stop)).toEqual([2, 0]);
  });

  it('names broken rules by the job’s stop numbers', () => {
    const plan = planDelivery([{}, { after: 2 }, { after: 1 }], travel, oneWay, new Map([[0, 'noRoad']]));
    expect(plan.broken).toHaveLength(1);
    expect([1, 2]).toContain(plan.broken[0]?.stop);
  });

  it('copes with no stop left', () => {
    const plan = planDelivery([{}], travel.slice(0, 2), DEFAULT_SETTINGS, new Map([[0, 'noRoad']]));
    expect(plan).toMatchObject({ path: [0], visits: [] });
  });
});
