import { describe, expect, it } from 'vitest';
import { describeCosts } from './describeCosts';

const added = (driveSeconds: number, finishSeconds = driveSeconds) => ({ driveSeconds, finishSeconds });

describe('describeCosts', () => {
  it('says what priority costs and buys, then what all rules add', () => {
    expect(describeCosts({ priority: { ...added(360, 420), earlierSeconds: 1440 }, rules: added(900) })).toEqual([
      'Priority costs 7 min (6 min more driving), and reaches those stops 24 min earlier.',
      'Together with your other rules, that is 15 min more driving than with no rules.',
    ]);
  });

  it('says the same without priority, without suggesting there is something before it', () => {
    expect(describeCosts({ priority: null, rules: added(540) })).toEqual([
      'Your rules add 9 min of driving compared with no rules.',
    ]);
  });

  it('does not repeat itself when priority is the only rule', () => {
    expect(describeCosts({ priority: { ...added(0), earlierSeconds: 0 }, rules: added(0) })).toEqual([
      'Priority costs no extra time.',
    ]);
  });

  it('judges a hand-set order', () => {
    const own = (seconds: number) => describeCosts({ rules: null, priority: null, ownOrder: added(seconds) });
    expect(own(600)).toEqual(['Your order takes 10 min longer than the best one found.']);
    expect(own(0)).toEqual(['Your order is as quick as the best one found.']);
  });

  it('speaks of rules alone, or says nothing', () => {
    expect(describeCosts({ priority: null, rules: added(10) })).toEqual(['Your rules add no driving.']);
    expect(describeCosts({ priority: null, rules: null })).toEqual([]);
  });
});
