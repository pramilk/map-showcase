import { describe, expect, it } from 'vitest';
import { dayBounds } from '../../../shared/astro/solar';
import { clockTime, dateIn, sunFacts, zoneLabel } from './sunFacts';

const NOON = Date.UTC(2026, 5, 21, 11);
const value = (rows: [string, string][], label: string) => rows.find(([name]) => name === label)?.[1];

describe('sunFacts', () => {
  it('gives London’s longest day in its own time', () => {
    const bounds = dayBounds('2026-06-21', 'Europe/London');
    if (!bounds) throw new Error('no day');
    const facts = sunFacts(NOON, bounds, { lat: 51.5, lon: -0.12 }, 'Europe/London');
    expect(facts.now).toBe('Daylight');
    expect(value(facts.rows, 'Sunrise')).toMatch(/^04:4\d$/);
    expect(value(facts.rows, 'Daylight')).toMatch(/^16 h/);
  });

  it('says when the sun does not set', () => {
    const bounds = dayBounds('2026-06-21', 'Europe/Oslo');
    if (!bounds) throw new Error('no day');
    const facts = sunFacts(NOON, bounds, { lat: 78.2, lon: 15.6 }, 'Europe/Oslo');
    expect(value(facts.rows, 'Sunset')).toBe('The sun does not set');
  });

  it('writes times, dates and zones', () => {
    expect(clockTime(NOON, 'UTC')).toBe('11:00');
    expect(clockTime(null, 'UTC')).toBe('none');
    expect(dateIn(NOON, 'Pacific/Auckland')).toBe('2026-06-21');
    expect(zoneLabel('Etc/GMT+9', NOON)).toContain('9');
    expect(zoneLabel('Europe/London', NOON)).toContain('Europe/London');
  });
});
