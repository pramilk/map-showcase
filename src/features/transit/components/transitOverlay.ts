// What the transit page draws: the hexagons of the reach map, the chosen journey, and the pins. Each is its own
// overlay whose layers never change, so switching between them only swaps their data.

import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
import type { ExpressionSpecification } from 'maplibre-gl';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { MapOverlay } from '../../../shared/map/MapSurface';
import { badgeId } from '../../../shared/map/numberBadge';
import { STOP_SIGN_ID } from '../../../shared/map/stopSign';
import type { Journey, Stop } from '../domain/journeys';
import { bandColors, bandEdges } from '../domain/reachBands';
import type { LineProperties } from '../domain/transitLines';
import type { HexProperties, VehicleProperties } from '../services/transitMessages';

/** The layer whose pins are dragged; a pin's `index` is 0 for the start (A) and 1 for B. */
export const TRANSIT_PIN_LAYER_ID = 'transit-handle';
/** The hexagons, hovered for their times. */
export const TRANSIT_HEX_LAYER_ID = 'transit-hex';

/** The colour of a ride on a line that has none of its own. */
export const RIDE_FALLBACK = '#14513f';
const WALK = '#52625b';

const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });

/** The colour of the band a time falls in. */
export function colorFor(minutes: number, limit: number): string {
  const edges = bandEdges(limit);
  const colors = bandColors(edges.length);
  const band = edges.findIndex((edge) => minutes < edge);
  return colors[band < 0 ? colors.length - 1 : band] ?? colors[0] ?? '';
}

/**
 * The hexagons, each in the colour of its band, over the roads and under the names. Only hexagons someone can walk to
 * are there, so the shading keeps to the land, and bridges and ferry routes stay in sight.
 */
export function hexOverlay(hexes: FeatureCollection<Polygon, HexProperties> | null, limit: number): MapOverlay {
  return {
    id: 'transit-hexes',
    under: 'labels',
    data: collection(
      hexes?.features.map((hex) => ({
        ...hex,
        properties: { ...hex.properties, color: colorFor(hex.properties.m, limit) },
      })) ?? [],
    ),
    layers: [
      {
        id: TRANSIT_HEX_LAYER_ID,
        type: 'fill',
        paint: {
          'fill-color': ['get', 'color'],
          // The roads underneath show through, faintly, to find your way by.
          'fill-opacity': 0.72,
        },
      },
      {
        // A hairline between hexagons, only when close enough to tell them apart.
        id: 'transit-hex-edge',
        type: 'line',
        minzoom: 12,
        paint: { 'line-color': '#ffffff', 'line-opacity': 0.35, 'line-width': 0.6 },
      },
    ],
  };
}

/** The transit lines, hovered for their names. */
export const TRANSIT_LINE_LAYER_ID = 'transit-line';

/** Every line in its own colour, rail and ferries wider, with a fine dark edge so pale colours show on a pale map. */
export function linesOverlay(lines: FeatureCollection<LineString, LineProperties> | null): MapOverlay {
  const width = (bus: number, major: number): ExpressionSpecification => [
    'interpolate',
    ['linear'],
    ['zoom'],
    10,
    ['case', ['get', 'major'], major * 0.6, bus * 0.5],
    15,
    ['case', ['get', 'major'], major * 1.6, bus * 1.6],
  ];
  return {
    id: 'transit-lines',
    data: collection(lines?.features ?? []),
    layers: [
      {
        id: 'transit-line-edge',
        type: 'line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1d2a24', 'line-opacity': 0.45, 'line-width': width(3.2, 5.6) },
      },
      {
        id: TRANSIT_LINE_LAYER_ID,
        type: 'line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': width(2, 4) },
      },
    ],
  };
}

/**
 * The route whose timetable is open: the way it goes in the direction shown, and its stops; and, larger, the stop
 * pointed at in the timetable.
 */
export function routeOverlay(
  shown: { path: [number, number][]; stops: readonly { lat: number; lon: number }[] } | null,
  color: string,
  focus: { lat: number; lon: number } | null = null,
  here: { lat: number; lon: number } | null = null,
): MapOverlay {
  // The stop the timetable was opened at stays marked; the one pointed at in the list is marked while it is.
  const marks = [here, focus === here ? null : focus].filter((stop): stop is { lat: number; lon: number } => !!stop);
  return {
    id: 'transit-route',
    data: collection(
      shown
        ? [
            {
              type: 'Feature',
              properties: { kind: 'line', color },
              geometry: { type: 'LineString', coordinates: shown.path },
            },
            ...shown.stops.map(
              (stop): Feature => ({
                type: 'Feature',
                properties: { kind: 'stop', color },
                geometry: { type: 'Point', coordinates: [stop.lon, stop.lat] },
              }),
            ),
            ...marks.map((stop) => ({
              type: 'Feature' as const,
              properties: { kind: 'focus', color },
              geometry: { type: 'Point' as const, coordinates: [stop.lon, stop.lat] },
            })),
          ]
        : [],
    ),
    layers: [
      {
        id: 'transit-route-casing',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'line'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 10 },
      },
      {
        id: 'transit-route-line',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'line'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 6 },
      },
      {
        id: 'transit-route-stop',
        type: 'circle',
        filter: ['==', ['get', 'kind'], 'stop'],
        paint: {
          'circle-radius': 4,
          'circle-color': '#ffffff',
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 2.5,
        },
      },
      {
        // A soft halo, then the stop filled in its route's colour and ringed in white.
        id: 'transit-route-focus-halo',
        type: 'circle',
        filter: ['==', ['get', 'kind'], 'focus'],
        paint: { 'circle-radius': 18, 'circle-color': ['get', 'color'], 'circle-opacity': 0.25 },
      },
      {
        id: 'transit-route-focus',
        type: 'circle',
        filter: ['==', ['get', 'kind'], 'focus'],
        paint: {
          'circle-radius': 8,
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 3,
        },
      },
    ],
  };
}

/** Stops are drawn from this zoom in: at street level, where there are few enough to tell apart. */
export const STOPS_MIN_ZOOM = 14;

/** Every stop, hovered for what leaves it. */
export const TRANSIT_STOPS_LAYER_ID = 'transit-stops';

/** Every stop as a small sign, from street zoom: too many to show further out, where the lines say enough. */
export function stopsOverlay(stops: FeatureCollection | null): MapOverlay {
  return {
    id: 'transit-stops',
    data: stops ?? collection([]),
    // The basemap's own bus and rail icons give way to these, which know what stops there; airports stay.
    basemapExclude: { sourceLayer: 'poi', property: 'class', values: ['bus', 'rail'] },
    layers: [
      {
        id: TRANSIT_STOPS_LAYER_ID,
        type: 'symbol',
        minzoom: STOPS_MIN_ZOOM,
        layout: {
          'icon-image': STOP_SIGN_ID,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.7, 17, 1.1],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
    ],
  };
}

/** The vehicles running now, hovered for where they are going. */
export const TRANSIT_VEHICLE_LAYER_ID = 'transit-vehicle';

/**
 * The vehicles of the routes in view, each as a badge with a bus or a train in its route's colour, over a pointer
 * turned the way it is going; over the lines and stops they run on.
 */
export function vehiclesOverlay(vehicles: FeatureCollection<Point, VehicleProperties> | null): MapOverlay {
  const size: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 10, 0.7, 14, 0.95, 17, 1.1];
  const symbol = { 'icon-size': size, 'icon-allow-overlap': true, 'icon-ignore-placement': true } as const;
  return {
    id: 'transit-vehicles',
    data: vehicles ?? collection([]),
    // A ring in the route's colour keeps spreading out from each vehicle and fading, so it reads as live.
    pulse: { layer: 'transit-vehicle-pulse', from: 11, to: 26, opacity: 0.5, periodMs: 1800 },
    layers: [
      {
        id: 'transit-vehicle-pulse',
        type: 'circle',
        // Drawn so until it moves, and so for good for a visitor who asks for less motion.
        paint: {
          'circle-radius': 18,
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.22,
          'circle-pitch-alignment': 'map',
        },
      },
      {
        id: 'transit-vehicle-heading',
        type: 'symbol',
        filter: ['>=', ['get', 'bearing'], 0],
        layout: {
          ...symbol,
          'icon-image': ['get', 'heading'],
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
        },
      },
      {
        id: TRANSIT_VEHICLE_LAYER_ID,
        type: 'symbol',
        layout: { ...symbol, 'icon-image': ['get', 'icon'] },
      },
    ],
  };
}

/** The start of the reach map ("S"), or the two ends of a trip ("A" and "B"). */
export function pinOverlay(pins: readonly { point: LatLon; label: 'S' | 'A' | 'B' }[]): MapOverlay {
  return {
    id: 'transit-pins',
    data: collection(
      pins.map(({ point, label }) => ({
        type: 'Feature',
        properties: { index: label === 'B' ? 1 : 0, badge: badgeId(label) },
        geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
      })),
    ),
    layers: [
      {
        id: 'transit-pin',
        type: 'symbol',
        layout: {
          'icon-image': ['get', 'badge'],
          'icon-anchor': 'bottom',
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      {
        id: TRANSIT_PIN_LAYER_ID,
        type: 'circle',
        paint: { 'circle-radius': 22, 'circle-opacity': 0, 'circle-translate': [0, -18] },
      },
    ],
  };
}

/** The stops of a journey's rides, in order: where you get on and off (nds), and those passed on the way. */
export function tripStops(journey: Journey | null): { stop: Stop; color: string; ends: boolean }[] {
  return (journey?.legs ?? []).flatMap((leg) => {
    if (leg.kind !== 'ride') return [];
    const color = leg.color || RIDE_FALLBACK;
    return [
      { stop: leg.from, color, ends: true },
      ...leg.between.map((stop) => ({ stop, color, ends: false })),
      { stop: leg.to, color, ends: true },
    ];
  });
}

/** The stops of the chosen journey, hovered for their names. */
export const TRANSIT_STOP_LAYER_ID = 'transit-stop';

/** The chosen journey: each ride in its line's colour, walks dotted, and its stops, larger where you get on and off. */
export function tripOverlay(from: LatLon | null, to: LatLon | null, journey: Journey | null): MapOverlay {
  const lines: Feature[] = [];
  const stops: Feature[] = tripStops(journey).map(({ stop, color, ends }, index) => ({
    type: 'Feature',
    properties: { kind: 'stop', index, color, ends },
    geometry: { type: 'Point', coordinates: [stop.lon, stop.lat] },
  }));
  for (const leg of journey?.legs ?? []) {
    if (leg.kind === 'ride') {
      const color = leg.color || RIDE_FALLBACK;
      lines.push({
        type: 'Feature',
        properties: { kind: 'ride', color },
        geometry: { type: 'LineString', coordinates: leg.path },
      });
    } else {
      const start = leg.from ?? from;
      const end = leg.to ?? to;
      if (!start || !end) continue;
      lines.push({
        type: 'Feature',
        properties: { kind: 'walk' },
        geometry: {
          type: 'LineString',
          coordinates: leg.path ?? [
            [start.lon, start.lat],
            [end.lon, end.lat],
          ],
        },
      });
    }
  }
  return {
    id: 'transit-trip',
    data: collection([...lines, ...stops]),
    layers: [
      {
        id: 'transit-walk',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'walk'],
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': WALK, 'line-width': 3, 'line-dasharray': [0.1, 2] },
      },
      {
        id: 'transit-ride-casing',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'ride'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 9 },
      },
      {
        id: 'transit-ride',
        type: 'line',
        filter: ['==', ['get', 'kind'], 'ride'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 5 },
      },
      {
        id: TRANSIT_STOP_LAYER_ID,
        type: 'circle',
        filter: ['==', ['get', 'kind'], 'stop'],
        paint: {
          'circle-radius': ['case', ['get', 'ends'], 5, 3],
          'circle-color': '#ffffff',
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': ['case', ['get', 'ends'], 3, 2],
        },
      },
    ],
  };
}
