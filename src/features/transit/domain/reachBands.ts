// The steps of time the reach map is coloured in: one hue, darkest for the quickest, so the eye goes first to the
// places reached soonest. Steps, not a smooth blend, because a time is read off a map by its band.

/** Quick to slow. Deep green, the site's own, to a pale green-yellow; legible on light and dark basemaps. */
export const BAND_COLORS = ['#0b3d2e', '#155f45', '#2a7f58', '#4f9e6a', '#86bd7f', '#c4dc9a'] as const;

/** The upper edge of each band, in minutes. */
export function bandEdges(limit: number): number[] {
  // Six bands where the limit allows, each a time people plan by: 5, 10 or 15 minutes.
  const step = limit <= 30 ? 5 : limit <= 60 ? 10 : 15;
  const edges: number[] = [];
  for (let edge = step; edge <= limit; edge += step) edges.push(edge);
  return edges;
}

/** The colour of each band, spread over the ramp so the slowest band is always the palest. */
export function bandColors(count: number): string[] {
  const last = BAND_COLORS.length - 1;
  return Array.from({ length: count }, (_, i): string =>
    count === 1 ? BAND_COLORS[0] : (BAND_COLORS[Math.round((i * last) / (count - 1))] ?? BAND_COLORS[0]),
  );
}
