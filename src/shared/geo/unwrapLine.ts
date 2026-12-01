/**
 * Keeps neighbouring positions of a line or ring less than half a turn apart, letting longitudes run past ±180. A
 * flat map then draws a shape that crosses the date line in one piece instead of stretching it round the world.
 */
export function unwrapLine(line: readonly (readonly [number, number])[]): [number, number][] {
  let previous: number | undefined;
  return line.map(([lon, lat]) => {
    const next = previous === undefined ? lon : lon - 360 * Math.round((lon - previous) / 360);
    previous = next;
    return [next, lat];
  });
}
