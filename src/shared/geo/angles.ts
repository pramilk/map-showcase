const COMPASS_16 = 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ');

/** Normalizes any angle to 0 <= bearing < 360. */
export function normalizeBearing(bearing: number): number {
  const wrapped = ((bearing % 360) + 360) % 360;
  return wrapped >= 360 ? 0 : wrapped;
}

export function compassPoint(bearing: number): string {
  return COMPASS_16[Math.round(normalizeBearing(bearing) / 22.5) % 16] ?? 'N';
}

/** Wraps a longitude into -180..180. */
export function wrapLongitude(lon: number): number {
  const wrapped = ((((lon + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 && lon > 0 ? 180 : wrapped;
}
