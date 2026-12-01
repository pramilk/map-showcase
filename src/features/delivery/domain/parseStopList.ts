import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';

export interface ListedPlace {
  point: LatLon;
  name?: string;
}

const LINE = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\t ]\s*(-?\d+(?:\.\d+)?)(?:\s*[,;\t ]\s*(.*))?$/;

/**
 * Reads a pasted list, one place per line: latitude, longitude and optionally a name, separated by commas, tabs or
 * spaces. Lines that are not read are returned so they can be shown.
 */
export function parseStopList(text: string): { places: ListedPlace[]; unread: string[] } {
  const places: ListedPlace[] = [];
  const unread: string[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const match = LINE.exec(line.trimEnd());
    const point = match && parseLatLon(`${match[1]},${match[2]}`);
    if (!point) {
      unread.push(line.trim());
      continue;
    }
    const name = match[3]?.trim();
    places.push({ point, ...(name && { name }) });
  }
  return { places, unread };
}
