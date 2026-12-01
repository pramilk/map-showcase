import { describe, expect, it } from 'vitest';
import { describeCosts } from './describeCosts';

const added = (driveSeconds: number, finishSeconds = driveSeconds) => ({ driveSeconds, finishSeconds });

describe('describeCosts', () => {
  it('says what priority costs and buys, then what all rules add', () => {
    expect(describeCosts({ priority: { ...added(360, 420), earlierSeconds: 1440 }, rules: added(900) })).toEqual([
      'Priority costs 7 min (6 min more driving), and reaches those stops 24 min earlier.',
      'All your rules together add 15 min of driving.',
    ]);
  });

  it('does not repeat itself when priority is the only rule', () => {
    expect(describeCosts({ priority: { ...added(0), earlierSeconds: 0 }, rules: added(0) })).toEqual([
      'Priority costs no extra time.',
    ]);
  });

  it('speaks of rules alone, or says nothing', () => {
    expect(describeCosts({ priority: null, rules: added(10) })).toEqual(['Your rules add no driving.']);
    expect(describeCosts({ priority: null, rules: null })).toEqual([]);
  });
});
