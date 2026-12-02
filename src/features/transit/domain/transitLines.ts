// Every line of a day as a map layer: one feature for each shape a route runs on, in the route's colour. Rail goes
// last, so it is drawn over the buses it crosses.

import type { Feature, FeatureCollection, LineString } from 'geojson';
import type { TransitDay, VehicleKind } from './transitDay';

export interface LineProperties {
  index: number;
  /** The route's number in the day's timetable, to ask for its times. */
  routeIndex: number;
  route: string;
  description: string;
  color: string;
  vehicle: VehicleKind;
  /** Rail and ferries are drawn wider than buses. */
  major: boolean;
}

const MAJOR: ReadonlySet<VehicleKind> = new Set(['tram', 'subway', 'rail', 'ferry', 'monorail']);

export function transitLines(day: TransitDay, fallbackColor: string): FeatureCollection<LineString, LineProperties> {
  const seen = new Set<string>();
  const lines: { route: number; shape: number }[] = [];
  for (let trip = 0; trip < day.tripPattern.length; trip++) {
    const shape = day.patternShape[day.tripPattern[trip] as number] as number;
    const route = day.tripRoute[trip] as number;
    const key = `${route}/${shape}`;
    if (shape < 0 || seen.has(key)) continue;
    seen.add(key);
    lines.push({ route, shape });
  }
  const major = (route: number) => MAJOR.has(day.routes[route]?.kind ?? 'bus');
  lines.sort((a, b) => Number(major(a.route)) - Number(major(b.route)));

  const features = lines.map(({ route, shape }, index): Feature<LineString, LineProperties> => {
    const info = day.routes[route];
    const coordinates: [number, number][] = [];
    for (let i = day.shapeStart[shape] as number; i < (day.shapeStart[shape + 1] as number); i++) {
      coordinates.push([(day.shapeLon[i] as number) / 1e6, (day.shapeLat[i] as number) / 1e6]);
    }
    return {
      type: 'Feature',
      properties: {
        index,
        routeIndex: route,
        route: info?.name ?? '',
        description: info?.description ?? '',
        color: legible(info?.color || fallbackColor),
        vehicle: info?.kind ?? 'bus',
        major: major(route),
      },
      geometry: { type: 'LineString', coordinates },
    };
  });
  return { type: 'FeatureCollection', features };
}

/**
 * A line's colour, deepened when it is pale: pale yellows and creams, such as the colour Metro gives all its buses,
 * vanish against the yellow roads of a street map. The hue stays, so the line is still recognisably its own.
 */
export function legible(color: string): string {
  const value = Number.parseInt(color.slice(1), 16);
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  const [r = 0, g = 0, b = 0] = channels;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance < 0.6) return color;
  const deeper = channels.map((channel) => Math.round(channel * 0.62));
  return `#${deeper.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
