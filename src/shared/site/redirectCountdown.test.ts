import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRedirectCountdown } from './redirectCountdown';

function box() {
  const element = document.createElement('p');
  element.hidden = true;
  element.innerHTML = '<span data-seconds></span>';
  return element;
}

describe('redirect countdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts down and then goes', () => {
    const element = box();
    const go = vi.fn();
    startRedirectCountdown(element, go, 3);
    expect(element.hidden).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(element.textContent).toBe('2');
    vi.advanceTimersByTime(2000);
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('stops as soon as the visitor does anything', () => {
    const element = box();
    const go = vi.fn();
    startRedirectCountdown(element, go, 2);
    document.dispatchEvent(new Event('keydown'));
    vi.advanceTimersByTime(5000);
    expect(go).not.toHaveBeenCalled();
    expect(element.hidden).toBe(true);
  });
});
