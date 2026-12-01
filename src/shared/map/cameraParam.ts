import type { MapCamera } from './MapCamera';

/** A camera in a URL: "zoom/lat/lon", followed by "/bearing/pitch" only when the view is turned or tilted. */
export function formatCamera({ zoom, lat, lon, bearing, pitch }: MapCamera): string {
  const parts = [zoom.toFixed(2), lat.toFixed(5), lon.toFixed(5)];
  const turn = bearing.toFixed(1);
  const tilt = pitch.toFixed(1);
  if (Number(turn) !== 0 || Number(tilt) !== 0) parts.push(turn, tilt);
  return parts.join('/');
}

export function parseCamera(text: string | null | undefined): MapCamera | null {
  const parts = (text ?? '').split('/');
  if ((parts.length !== 3 && parts.length !== 5) || parts.some((part) => part.trim() === '')) return null;
  const [zoom = Number.NaN, lat = Number.NaN, lon = Number.NaN, bearing = 0, pitch = 0] = parts.map(Number);
  const valid =
    zoom >= 0 &&
    zoom <= 24 &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    Math.abs(bearing) <= 360 &&
    pitch >= 0 &&
    pitch <= 85;
  return valid ? { zoom, lat, lon, bearing, pitch } : null;
}
