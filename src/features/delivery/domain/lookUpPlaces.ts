import type { Geocoder } from '../../../shared/geocode/Geocoder';
import { type ListedPlace, parseStopList } from './parseStopList';

/** The most lines looked up from one paste: as many as a run holds. */
const MAX_LOOKUPS = 50;

export interface LookedUp {
  /** The places to add, in the order given. */
  places: ListedPlace[];
  /** Lines that are neither coordinates nor an address that was found. */
  notFound: string[];
}

/**
 * Reads typed or pasted lines: coordinates as they are, anything else as an address to look up, one at a time. A line
 * found is named as the service writes the address.
 */
export async function lookUpPlaces(text: string, geocoder: Geocoder): Promise<LookedUp> {
  const places: ListedPlace[] = [];
  const notFound: string[] = [];
  let lookups = 0;
  for (const line of text.split('\n').map((each) => each.trim())) {
    if (!line) continue;
    const [coordinates] = parseStopList(line).places;
    if (coordinates) {
      places.push(coordinates);
      continue;
    }
    const [best] = lookups++ < MAX_LOOKUPS ? await geocoder.search(line) : [];
    if (best) places.push({ point: { lat: best.lat, lon: best.lon }, name: best.address });
    else notFound.push(line);
  }
  return { places, notFound };
}
