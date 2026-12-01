// The eclipses one place sees, ready to list and to choose from.
import { listEclipses } from './eclipse';
import { listLunarEclipses } from './lunarEclipse';

const DAY = 24 * 3600 * 1000;

/**
 * The id of the eclipse that a place saw at this moment. A place's own greatest eclipse can fall a little after the one
 * for the whole Earth, so the nearest within a day or two is taken.
 */
export function eclipseIdAt(type: 'solar' | 'lunar', ms: number): string | null {
  const year = new Date(ms).getUTCFullYear();
  const around = type === 'solar' ? listEclipses(year - 1, year + 1) : listLunarEclipses(year - 1, year + 1);
  let best: { id: string; gap: number } | null = null;
  for (const { id, peak } of around) {
    const gap = Math.abs(peak - ms);
    if (gap < 2 * DAY && (!best || gap < best.gap)) best = { id, gap };
  }
  return best?.id ?? null;
}
