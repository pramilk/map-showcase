import { describe, expect, it } from 'vitest';
import { formatClock, formatDate, formatDuration } from './formatTime';
import { BAND_COLORS, bandColors, bandEdges } from './reachBands';
import { clockOf, decodeTransitView, EMPTY_TRANSIT, encodeTransitView, minutesOf } from './transitViewState';

describe('the page address', () => {
  it('leaves out what is as it starts', () => {
    expect(encodeTransitView(EMPTY_TRANSIT)).toBe('');
    expect(decodeTransitView('')).toEqual(EMPTY_TRANSIT);
  });

  it('keeps a trip, its day, time, limit and way of timing, and reads them back', () => {
    const state = {
      ...EMPTY_TRANSIT,
      mode: 'trip' as const,
      from: { lat: 47.6097, lon: -122.3422 },
      to: { lat: 47.6553, lon: -122.3035 },
      when: 'arrive' as const,
      day: 'sunday' as const,
      at: 17 * 60 + 35,
      limit: 30,
      walk: 5,
      exact: true,
      lines: true,
    };
    const fragment = encodeTransitView(state);
    expect(fragment).toBe(
      'mode=trip&from=47.60970,-122.34220&to=47.65530,-122.30350&when=arrive&day=sunday&at=17:35&t=30&walk=5&exact=1&lines=1',
    );
    expect(decodeTransitView(`#${fragment}`)).toEqual(state);
  });

  it('keeps leaving now, which is worked out again when the page opens', () => {
    expect(encodeTransitView({ ...EMPTY_TRANSIT, when: 'now' })).toBe('when=now');
    expect(decodeTransitView('#when=now').when).toBe('now');
  });

  it('keeps a longest walk from 5 to 60 minutes, in steps of 5', () => {
    expect(decodeTransitView('#walk=45').walk).toBe(45);
    expect(encodeTransitView({ ...EMPTY_TRANSIT, walk: 45 })).toBe('walk=45');
    for (const bad of ['0', '65', '12', 'far']) expect(decodeTransitView(`#walk=${bad}`).walk).toBe(15);
  });

  it('ignores values it does not know', () => {
    expect(decodeTransitView('#mode=fly&when=later&day=friday&at=25:00&t=17&walk=7&exact=yes')).toEqual(EMPTY_TRANSIT);
  });

  it('writes and reads clock times', () => {
    expect(clockOf(485)).toBe('08:05');
    expect(clockOf(1440 + 30)).toBe('00:30');
    expect(minutesOf('8:05')).toBe(485);
    expect(minutesOf('24:00')).toBeNull();
    expect(minutesOf('noon')).toBeNull();
  });
});

describe('times as riders read them', () => {
  it('writes clock times, wrapping past midnight', () => {
    expect(formatClock(8 * 3600 + 4 * 60)).toBe('8:04 am');
    expect(formatClock(12 * 3600)).toBe('12:00 pm');
    expect(formatClock(0)).toBe('12:00 am');
    expect(formatClock(25 * 3600 + 5 * 60)).toBe('1:05 am');
  });

  it('writes durations', () => {
    expect(formatDuration(20)).toBe('1 min');
    expect(formatDuration(25 * 60)).toBe('25 min');
    expect(formatDuration(65 * 60)).toBe('1 hr 5 min');
    expect(formatDuration(120 * 60)).toBe('2 hr');
  });

  it('writes dates', () => {
    expect(formatDate('2027-01-04')).toMatch(/Monday,? 4 January 2027/);
    expect(formatDate('2027-01-04', false)).toBe('4 January 2027');
  });
});

describe('the colour bands', () => {
  it('steps by 5, 10 or 15 minutes', () => {
    expect(bandEdges(15)).toEqual([5, 10, 15]);
    expect(bandEdges(30)).toEqual([5, 10, 15, 20, 25, 30]);
    expect(bandEdges(60)).toEqual([10, 20, 30, 40, 50, 60]);
    expect(bandEdges(90)).toEqual([15, 30, 45, 60, 75, 90]);
  });

  it('always runs from the darkest to the palest', () => {
    expect(bandColors(3)).toEqual([BAND_COLORS[0], BAND_COLORS[3], BAND_COLORS[5]]);
    expect(bandColors(6)).toEqual([...BAND_COLORS]);
    expect(bandColors(1)).toEqual([BAND_COLORS[0]]);
  });
});
