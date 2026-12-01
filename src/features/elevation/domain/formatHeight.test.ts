import { describe, expect, it } from 'vitest';
import { formatHeight } from './formatHeight';

describe('formatHeight', () => {
  it('uses the height unit that goes with the distance unit', () => {
    expect(formatHeight(1000, 'km')).toBe('1,000 m');
    expect(formatHeight(1000, 'mi')).toBe('3,281 ft');
    expect(formatHeight(-10, 'nmi')).toBe('-33 ft');
  });
});
