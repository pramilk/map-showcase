import { describe, expect, it } from 'vitest';
import { formatClock, fromTimeInput, toTimeInput } from './clockTime';

describe('clock times', () => {
  it('writes a time of day', () => {
    expect(formatClock(0)).toBe('12:00 AM');
    expect(formatClock(9 * 60 + 5)).toBe('9:05 AM');
    expect(formatClock(12 * 60 + 30)).toBe('12:30 PM');
    expect(formatClock(25 * 60)).toBe('1:00 AM +1 day');
  });

  it('converts to and from time inputs', () => {
    expect(toTimeInput(545)).toBe('09:05');
    expect(toTimeInput(undefined)).toBe('');
    expect(fromTimeInput('09:05')).toBe(545);
    expect(fromTimeInput('')).toBeUndefined();
    expect(fromTimeInput('99:00')).toBeUndefined();
  });
});
