// Numbered round markers drawn on demand, so they need no font files from the basemap and survive style changes.

const PREFIX = 'badge-';
export const BADGE_PIXEL_RATIO = 2;
const SIZE = 52;
/** The --route survey orange. */
const COLOR = '#c2490f';

export const badgeId = (value: number) => `${PREFIX}${value}`;

/** The number in a badge image id, or null for any other id. */
export function badgeNumber(id: string): number | null {
  const value = id.startsWith(PREFIX) ? Number(id.slice(PREFIX.length)) : Number.NaN;
  return Number.isInteger(value) && value >= 0 ? value : null;
}

/** The badge's pixels, or null where there is no canvas to draw on. */
export function drawBadge(value: number): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const middle = SIZE / 2;
  context.beginPath();
  context.arc(middle, middle, middle - 3, 0, 2 * Math.PI);
  context.fillStyle = COLOR;
  context.fill();
  context.lineWidth = 5;
  context.strokeStyle = '#ffffff';
  context.stroke();
  context.fillStyle = '#ffffff';
  context.font = `700 ${value > 9 ? 22 : 26}px "Inter Variable", system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(value), middle, middle + 1);
  return context.getImageData(0, 0, SIZE, SIZE);
}
