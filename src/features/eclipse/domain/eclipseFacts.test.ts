import { describe, expect, it } from 'vitest';
import { listEclipses } from './eclipse';
import { longDate, lunarFacts, solarFacts } from './eclipseFacts';
import { listLunarEclipses } from './lunarEclipse';

const total = listEclipses(2024, 2024).find((eclipse) => eclipse.id === '2024-04-08');

describe('eclipseFacts', () => {
  it('says what a place in the path sees', () => {
    if (!total) throw new Error('no eclipse');
    const facts = solarFacts(total, { lat: 32.78, lon: -96.8 });
    expect(facts.headline).toBe('Total here, 100% of the sun covered.');
    expect(facts.rows.map(([label]) => label)).toContain('Total for');
    expect(facts.disc).not.toBeNull();
    expect(longDate(total.peak)).toBe('8 April 2024');
  });

  it('never calls a partial eclipse the whole sun', () => {
    const spain = listEclipses(2026, 2026).find((eclipse) => eclipse.id === '2026-08-12');
    if (!spain) throw new Error('no eclipse');
    // Just outside the path of totality.
    expect(solarFacts(spain, { lat: 40.42, lon: -3.7 }).headline).toBe('Partial here, 99% of the sun covered.');
  });

  it('says when a place sees nothing', () => {
    if (!total) throw new Error('no eclipse');
    expect(solarFacts(total, { lat: -33.9, lon: 151.2 }).headline).toContain('cannot be seen');
    const [lunar] = listLunarEclipses(2025, 2025);
    if (!lunar) throw new Error('no eclipse');
    const both = [lunarFacts(lunar, { lat: 40, lon: -75 }), lunarFacts(lunar, { lat: 40, lon: 105 })];
    expect(both.some((facts) => facts.rows.length > 0)).toBe(true);
  });
});
