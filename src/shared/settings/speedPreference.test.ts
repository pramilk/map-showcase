import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatSpeed } from '../path/distanceUnits';
import { paceOf, readSpeeds, SPEED_EVENT, USUAL_SPEEDS, WALK_SPEED_KEY } from './speedPreference';

const choose = (detail: { walk?: string; bike?: string }) => {
  if (detail.walk) {
    try {
      window.localStorage.setItem(WALK_SPEED_KEY, detail.walk);
    } catch {
      // As the settings window does: the event still carries the choice.
    }
  }
  window.dispatchEvent(new CustomEvent(SPEED_EVENT, { detail }));
};

describe('speedPreference', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('reads the usual speeds until others are chosen, and the same object while they stay', () => {
    expect(readSpeeds()).toEqual(USUAL_SPEEDS);
    choose({ walk: 'brisk' });
    const brisk = readSpeeds();
    expect(brisk.walkKmh).toBe(6);
    expect(readSpeeds()).toBe(brisk);
  });

  it('copes with nonsense and with blocked storage', () => {
    window.localStorage.setItem(WALK_SPEED_KEY, 'sprint');
    expect(readSpeeds().walkKmh).toBe(USUAL_SPEEDS.walkKmh);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    choose({ walk: 'slow' });
    expect(readSpeeds().walkKmh).toBe(4);
  });

  it('tells how much longer each way takes; driving never changes', () => {
    const speeds = { walkKmh: 4, bikeKmh: 24 };
    expect(paceOf('walk', speeds)).toBeCloseTo(5.1 / 4);
    expect(paceOf('bike', speeds)).toBeCloseTo(0.75);
    expect(paceOf('drive', speeds)).toBe(1);
  });

  it('says a speed in the distance unit chosen', () => {
    expect(formatSpeed(5.1, 'km')).toBe('5.1 km/h');
    expect(formatSpeed(18, 'km')).toBe('18 km/h');
    expect(formatSpeed(5.1, 'mi')).toBe('3.2 mph');
    expect(formatSpeed(24, 'mi')).toBe('14.9 mph');
  });
});
