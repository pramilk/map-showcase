import { describe, expect, it } from 'vitest';
import { formatDuration } from './formatDuration';

describe('formatDuration', () => {
  it('writes minutes, then hours', () => {
    expect(formatDuration(10)).toBe('1 min');
    expect(formatDuration(2700)).toBe('45 min');
    expect(formatDuration(7200)).toBe('2 h');
    expect(formatDuration(7500)).toBe('2 h 5 min');
  });
});
