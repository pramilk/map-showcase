import { describe, expect, it } from 'vitest';
import { stopsOfTrip, tripCount } from '../domain/transitDay';
import { decodeTransitDay, encodeTransitDay } from '../domain/transitFormat';
import { SAMPLE_FILES, sampleFeed } from '../testing/sampleFeed';
import { csvRows, readCsv } from './csv';
import { dayKindOf, feedDates, fillTimes, gtfsToDay, secondsOf, servicesOn, vehicleKind } from './gtfsToDay';
import { typicalDates } from './typicalDates';

describe('reading CSV', () => {
  it('reads quoted fields, doubled quotes, a byte-order mark and CRLF', () => {
    const rows = csvRows('﻿a,b\r\n"x, y","say ""hi"""\r\n1,\n', ['a', 'b']);
    expect(rows).toEqual([
      { a: 'x, y', b: 'say "hi"' },
      { a: '1', b: '' },
    ]);
  });

  it('gives a blank for a column the file lacks, and reads a last line with no newline', () => {
    const seen: string[] = [];
    readCsv('a\n1\n2', (get) => seen.push(`${get('a')}|${get('missing')}`));
    expect(seen).toEqual(['1|', '2|']);
  });
});

describe('GTFS details', () => {
  it('reads times past midnight and leaves blanks as NaN', () => {
    expect(secondsOf('25:01:02')).toBe(90062);
    expect(secondsOf(' 8:00:00')).toBe(28800);
    expect(secondsOf('')).toBeNaN();
  });

  it('fills blank times between timed stops evenly', () => {
    expect(fillTimes([0, Number.NaN, Number.NaN, 90])).toEqual([0, 30, 60, 90]);
    expect(fillTimes([Number.NaN, 10])).toEqual([Number.NaN, 10]);
  });

  it('names vehicles from basic and extended route types', () => {
    expect(vehicleKind('3')).toBe('bus');
    expect(vehicleKind('1')).toBe('subway');
    expect(vehicleKind('4')).toBe('ferry');
    expect(vehicleKind('109')).toBe('rail');
    expect(vehicleKind('700')).toBe('bus');
    expect(vehicleKind('1000')).toBe('ferry');
  });

  it('knows which services run on a date, holidays included', () => {
    expect([...servicesOn(sampleFeed(), '20261209')]).toEqual(['WK']);
    expect([...servicesOn(sampleFeed(), '20261225')]).toEqual(['SA']);
    expect(dayKindOf('20261209')).toBe('weekday');
    expect(dayKindOf('20261213')).toBe('sunday');
  });

  it('takes the dates from feed_info, or else from the calendar', () => {
    expect(feedDates(sampleFeed())).toEqual({ from: '20261201', until: '20270131' });
    const { 'feed_info.txt': _, ...withoutInfo } = SAMPLE_FILES;
    expect(feedDates(sampleFeed(withoutInfo))).toEqual({ from: '20261201', until: '20270131' });
  });

  it('picks ordinary days, never a holiday, and leaves out a day with no service', () => {
    // Christmas Day, a Friday, runs the Saturday timetable, so it is not picked as the Saturday.
    expect(typicalDates([sampleFeed()], '20261225')).toEqual({ weekday: '20261228', saturday: '20261226' });
  });
});

describe('a day built from GTFS', () => {
  const skipped: string[] = [];
  const day = gtfsToDay([sampleFeed()], { region: 'sample', date: '20261209', onSkip: (why) => skipped.push(why) });

  it('describes the day and its feeds', () => {
    expect(day).toMatchObject({
      region: 'sample',
      kind: 'weekday',
      date: '2026-12-09',
      validFrom: '2026-12-01',
      validUntil: '2027-01-31',
      timeZone: 'America/Los_Angeles',
      agencies: [{ name: 'Sample Transit', url: 'https://transit.test' }],
    });
    expect(day.routes.map(({ name, description, kind, color }) => [name, description, kind, color])).toEqual([
      ['1', 'Alpha – Charlie', 'bus', '#fdb71a'],
      ['2', 'Delta, via Bravo', 'bus', ''],
      ['Water Taxi', '', 'ferry', '#4298cc'],
    ]);
  });

  it('keeps stops, not stations, in microdegrees', () => {
    expect(day.stopNames).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Pier']);
    expect([...day.stopLon.slice(0, 3)]).toEqual([0, 10000, 20000]);
  });

  it("keeps only the day's trips, skipping one whose times run backwards", () => {
    expect(tripCount(day)).toBe(4);
    expect(skipped).toEqual(['trip bad of sample has times out of order']);
  });

  it('shares a pattern between trips with the same stops, in the order they leave', () => {
    expect(day.patternStart.length - 1).toBe(3);
    expect([...stopsOfTrip(day, 0)].map((stop) => day.stopNames[stop])).toEqual(['Alpha', 'Bravo', 'Charlie']);
    expect([...day.tripStart]).toEqual([28800, 30000, 28980, 90000]);
    expect(day.headsigns[day.tripHeadsign[0] ?? 0]).toBe('Charlie');
  });

  it('stores times from the first departure, filling a blank one', () => {
    const at = (trip: number) => [
      ...day.times.subarray(2 * (day.timeStart[trip] ?? 0), 2 * ((day.timeStart[trip] ?? 0) + 3)),
    ];
    expect(at(0)).toEqual([0, 0, 300, 300, 600, 600]);
    expect(at(1)).toEqual([0, 0, 300, 360, 600, 600]);
  });

  it('comes back the same from its file', () => {
    const copy = decodeTransitDay(encodeTransitDay(day).slice().buffer);
    expect(copy).toEqual(day);
  });

  it('refuses a file of another kind or version', () => {
    expect(() => decodeTransitDay(new Uint8Array(16).buffer)).toThrow(/not a transit timetable/);
    const bytes = encodeTransitDay(day);
    new DataView(bytes.buffer).setUint32(4, 99, true);
    expect(() => decodeTransitDay(bytes.buffer as ArrayBuffer)).toThrow(/format 99/);
    const whole = encodeTransitDay(day);
    expect(() => decodeTransitDay(whole.slice(0, 200).buffer)).toThrow(/cut short/);
    expect(() => decodeTransitDay(whole.slice(0, whole.length - 8).buffer)).toThrow(/cut short/);
  });
});
