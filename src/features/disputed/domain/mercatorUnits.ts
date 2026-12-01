// Web Mercator in units of degrees of longitude: x is the longitude, y grows southwards.

const MAX_LATITUDE = 85.0511287798066;
const RAD = Math.PI / 180;

export function project(lon: number, lat: number): [number, number] {
  const clamped = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, lat));
  return [lon, -Math.log(Math.tan(Math.PI / 4 + (clamped * RAD) / 2)) / RAD];
}

export type BBox = [west: number, south: number, east: number, north: number];
