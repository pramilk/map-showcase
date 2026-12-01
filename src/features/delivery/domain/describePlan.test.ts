import { describe, expect, it } from 'vitest';
import type { DeliveryPlan } from './DeliveryPlan';
import { DEFAULT_SETTINGS } from './DeliverySettings';
import { describeProblems } from './describePlan';

const plan = {
  visits: [
    { stop: 0, lateSeconds: 0 },
    { stop: 1, lateSeconds: 700 },
  ],
  totals: { finish: 10 * 3600 + 600 },
  broken: [{ stop: 0, rule: 'after' }],
  leftOut: [{ stop: 2, reason: 'noRoad' }],
} as unknown as DeliveryPlan;

describe('describeProblems', () => {
  it('names left out stops, broken rules, lateness and overtime', () => {
    const lines = describeProblems(plan, { ...DEFAULT_SETTINGS, shiftEndsAt: 600 }, (stop) => `Stop ${stop + 1}`);
    expect(lines).toEqual([
      'Stop 3 is too far from any road. Move its pin closer to one, so it is not on the route.',
      'Stop 1 could not come after the stop it should follow: the rules contradict each other.',
      'Stop 2 is reached 12 min after its deadline.',
      'The run ends 10 min after 10:00 AM.',
    ]);
  });

  it('is empty when all is well', () => {
    const fine = { ...plan, visits: [], broken: [], leftOut: [] };
    expect(describeProblems(fine, DEFAULT_SETTINGS, String)).toEqual([]);
  });
});
