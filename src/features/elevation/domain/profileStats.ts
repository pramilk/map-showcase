export interface ProfileStats {
  min: number;
  max: number;
  /** Total climbing and descending, metres. */
  gain: number;
  loss: number;
}

/** Rises and falls smaller than this are treated as noise in the elevation data, not climbing. */
const NOISE_M = 3;

export function profileStats(elevations: readonly number[]): ProfileStats | null {
  const [first] = elevations;
  if (first === undefined) return null;
  let reference = first;
  let gain = 0;
  let loss = 0;
  for (const elevation of elevations) {
    const change = elevation - reference;
    if (Math.abs(change) < NOISE_M) continue;
    if (change > 0) gain += change;
    else loss -= change;
    reference = elevation;
  }
  return { min: Math.min(...elevations), max: Math.max(...elevations), gain, loss };
}
