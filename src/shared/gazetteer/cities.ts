// "Where do you mean?" without a geocoding service: a city from the bundled list, or coordinates.
import { sphericalDistance } from '../geo/geodesy';
import type { LatLon } from '../geo/LatLon';
import { parseLatLon } from '../geo/parseLatLon';
import { formatPoint } from '../url/formatPoint';
import { WORLD_CITIES } from '../world/worldCities';

export interface City extends LatLon {
  name: string;
  country: string;
  /** IANA time zone. */
  zone: string;
  /** "London, United Kingdom". */
  label: string;
}

export const CITIES: readonly City[] = WORLD_CITIES.map(([name, country, lat, lon, zone]) => ({
  name,
  country,
  lat,
  lon,
  zone,
  label: name === country ? name : `${name}, ${country}`,
}));

/** Lower case without accents or apostrophes, so that "Bogota" finds "Bogotá". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/gi, 'o')
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const ALIASES: Record<string, string> = {
  'new york city': 'new york',
  nyc: 'new york',
  bombay: 'mumbai',
  bangalore: 'bengaluru',
  calcutta: 'kolkata',
  madras: 'chennai',
  peking: 'beijing',
  saigon: 'ho chi minh city',
  kiev: 'kyiv',
  'washington dc': 'washington',
};

export function findCity(query: string): City | null {
  const folded = fold(query);
  if (!folded) return null;
  const wanted = ALIASES[folded] ?? folded;
  return CITIES.find((c) => fold(c.label) === wanted) ?? CITIES.find((c) => fold(c.name) === wanted) ?? null;
}

export interface Place extends LatLon {
  /** A city label, or the coordinates. */
  name: string;
}

/** A listed city or "latitude, longitude"; null if it is neither. */
export function resolvePlace(text: string): Place | null {
  const city = findCity(text);
  if (city) return { lat: city.lat, lon: city.lon, name: city.label };
  const point = parseLatLon(text);
  return point ? { ...point, name: formatPoint(point) } : null;
}

export function nearestCity(point: LatLon): { city: City; metres: number } | null {
  let best: { city: City; metres: number } | null = null;
  for (const city of CITIES) {
    const metres = sphericalDistance(point, city);
    if (!best || metres < best.metres) best = { city, metres };
  }
  return best;
}

/** Closer than this to a listed city, that city's time zone is the best guess without zone boundaries. */
const ZONE_CITY_METRES = 800_000;

/** A time zone for bare coordinates: a nearby listed city's, else the whole hour that matches the longitude. */
export function guessZone(point: LatLon): string {
  const near = nearestCity(point);
  if (near && near.metres <= ZONE_CITY_METRES) return near.city.zone;
  const hours = Math.round(point.lon / 15);
  // The IANA "Etc/GMT" names have their signs reversed: Etc/GMT-3 is three hours ahead of UTC.
  return hours === 0 ? 'UTC' : `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`;
}
