import { describe, expect, it } from 'vitest';
import { decodeSunView, EMPTY_SUN, encodeSunView, isDate } from './sunViewState';

describe('sunViewState', () => {
  it('keeps the place and the moment in the address', () => {
    const fragment = 'from=51.50000,-0.12000&d=2026-06-21&m=720&base=none';
    expect(encodeSunView(decodeSunView(`#${fragment}`))).toBe(fragment);
  });

  it('follows the clock unless a whole, real moment is given', () => {
    expect(decodeSunView('d=2026-02-30&m=10').when).toBeNull();
    expect(decodeSunView('d=2026-06-21').when).toBeNull();
    expect(decodeSunView('d=2026-06-21&m=1440').when).toBeNull();
    expect(decodeSunView('d=junk&m=1')).toEqual(EMPTY_SUN);
    expect(isDate('2028-02-29')).toBe(true);
    expect(isDate('2027-02-29')).toBe(false);
  });
});
