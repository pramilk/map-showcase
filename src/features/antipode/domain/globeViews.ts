// The drawings of the antipode map, as path strings: a globe seen from above a point, and a flat world with every land
// mass also drawn at its antipodes.
import { geoDistance, geoEquirectangular, geoGraticule, geoOrthographic, geoPath } from 'd3-geo';
import type { MultiPolygon } from 'geojson';
import { wrapLongitude } from '../../../shared/geo/angles';
import type { LatLon } from '../../../shared/geo/LatLon';
import { clampView, MAX_ZOOM, MIN_ZOOM, type PanelView } from '../../../shared/projections/mapProjections';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import { countryGeometry } from './antipode';

export const landOf = (shapes: readonly CountryShape[]): MultiPolygon => ({
  type: 'MultiPolygon',
  coordinates: shapes.flatMap((shape) => countryGeometry(shape).coordinates),
});

/**
 * A whole geometry moved to its antipodes. Reflection through the centre turns every ring inside out, so each is
 * reversed; otherwise it would fill the rest of the globe.
 */
export const antipodalGeometry = (geometry: MultiPolygon): MultiPolygon => ({
  type: 'MultiPolygon',
  coordinates: geometry.coordinates.map((polygon) =>
    polygon.map((ring) => ring.map(([lon = 0, lat = 0]) => [lon > 0 ? lon - 180 : lon + 180, -lat]).reverse()),
  ),
});

export const GLOBE_SIZE = 320;
export const GLOBE_MAX_ZOOM = 8;
const GLOBE_RADIUS = GLOBE_SIZE / 2 - 2;

const globeProjection = (centre: LatLon, zoom: number) =>
  geoOrthographic()
    .rotate([-centre.lon, -centre.lat])
    .scale(GLOBE_RADIUS * zoom)
    .translate([GLOBE_SIZE / 2, GLOBE_SIZE / 2]);

export function renderGlobe(centre: LatLon, land: MultiPolygon, zoom = 1) {
  const path = geoPath(globeProjection(centre, zoom)).digits(1);
  return {
    sphere: path({ type: 'Sphere' }) ?? '',
    graticule: path(geoGraticule().step([30, 30])()) ?? '',
    land: path(land) ?? '',
  };
}

/** The place under (x, y) on such a globe, or null off the globe. */
export function globePoint(centre: LatLon, x: number, y: number, zoom = 1): LatLon | null {
  if (Math.hypot(x - GLOBE_SIZE / 2, y - GLOBE_SIZE / 2) > GLOBE_RADIUS * zoom) return null;
  const hit = globeProjection(centre, zoom).invert?.([x, y]);
  return hit && Number.isFinite(hit[0]) && Number.isFinite(hit[1]) ? { lon: hit[0], lat: hit[1] } : null;
}

/** Where a place appears on such a globe, or null when it is round the back. */
export function globeXY(centre: LatLon, point: LatLon, zoom = 1): [number, number] | null {
  if (geoDistance([centre.lon, centre.lat], [point.lon, point.lat]) > Math.PI / 2) return null;
  return globeProjection(centre, zoom)([point.lon, point.lat]);
}

/** The new centre after dragging a globe by (dx, dy) drawing units. */
export function rotateGlobe(centre: LatLon, dx: number, dy: number, zoom = 1): LatLon {
  const degrees = 180 / (Math.PI * GLOBE_RADIUS * zoom);
  return { lon: wrapLongitude(centre.lon - dx * degrees), lat: Math.max(-90, Math.min(90, centre.lat + dy * degrees)) };
}

export const OVERLAY_WIDTH = 960;
export const OVERLAY_HEIGHT = 480;

export interface Overlay {
  land: string;
  antipodes: string;
  graticule: string;
}

export function renderOverlay(land: MultiPolygon): Overlay {
  const path = geoPath(
    geoEquirectangular()
      .scale(OVERLAY_WIDTH / (2 * Math.PI))
      .translate([OVERLAY_WIDTH / 2, OVERLAY_HEIGHT / 2]),
  ).digits(1);
  return {
    land: path(land) ?? '',
    antipodes: path(antipodalGeometry(land)) ?? '',
    graticule: path(geoGraticule().step([30, 30])()) ?? '',
  };
}

export const overlayXY = ({ lat, lon }: LatLon): [number, number] => [
  ((lon + 180) / 360) * OVERLAY_WIDTH,
  ((90 - lat) / 180) * OVERLAY_HEIGHT,
];

export function overlayPoint(x: number, y: number): LatLon | null {
  if (x < 0 || y < 0 || x > OVERLAY_WIDTH || y > OVERLAY_HEIGHT) return null;
  return { lon: (x / OVERLAY_WIDTH) * 360 - 180, lat: 90 - (y / OVERLAY_HEIGHT) * 180 };
}

/** Zooms the world map by `factor`, keeping the map point (x, y) where it is on screen. */
export function zoomOverlayAt(view: PanelView, factor: number, x: number, y: number): PanelView {
  const from = clampView(view, OVERLAY_WIDTH, OVERLAY_HEIGHT);
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, from.zoom * factor));
  const ratio = from.zoom / zoom;
  return clampView(
    { zoom, cx: x + (from.cx - x) * ratio, cy: y + (from.cy - y) * ratio },
    OVERLAY_WIDTH,
    OVERLAY_HEIGHT,
  );
}

const xmlText = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The world map with both places, as a picture file of its own, with its colours written in. */
export function exportOverlaySvg(overlay: Overlay, places: readonly (LatLon & { name: string })[]): string {
  const dots = places.map((place, i) => {
    const [x, y] = overlayXY(place);
    const end = x > OVERLAY_WIDTH - 220;
    return (
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="${i ? '#14513f' : '#c2490f'}" stroke="#fff" stroke-width="2"/>` +
      `<text x="${(x + (end ? -10 : 10)).toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="${end ? 'end' : 'start'}" font-size="14" fill="#14231e" stroke="#fff" stroke-width="3" paint-order="stroke">${xmlText(place.name)}</text>`
    );
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OVERLAY_WIDTH}" height="${OVERLAY_HEIGHT}" viewBox="0 0 ${OVERLAY_WIDTH} ${OVERLAY_HEIGHT}" font-family="system-ui, sans-serif">`,
    '<title>Land and the land opposite it</title>',
    `<rect width="${OVERLAY_WIDTH}" height="${OVERLAY_HEIGHT}" fill="#f4f7f5"/>`,
    `<path d="${overlay.graticule}" fill="none" stroke="#dde5e1"/>`,
    `<path d="${overlay.land}" fill="#c5d2cb"/>`,
    `<path d="${overlay.antipodes}" fill="#e8590c" fill-opacity="0.35" stroke="#a33a00" stroke-width="0.8"/>`,
    ...dots,
    '</svg>',
  ].join('');
}
