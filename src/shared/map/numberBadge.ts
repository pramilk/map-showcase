// Labelled map pins drawn on demand, so they need no font files from the basemap and survive style changes.

const PREFIX = 'badge-';
export const BADGE_PIXEL_RATIO = 2;
const WIDTH = 68;
const HEIGHT = 88;
const CENTER_X = WIDTH / 2;
const HEAD_Y = 32;
const HEAD_R = 27;
/** The point of the pin, which marks the place. Layers anchor the image by its bottom edge. */
const TIP_Y = HEIGHT - 4;
/** The --route survey orange, and a deeper shade of it for the rim. */
const COLOR = '#c2490f';
const RIM = '#8f3208';

export const badgeId = (label: string | number) => `${PREFIX}${label}`;

/** Pins say a number, "S" for a start, or "!" for a place that cannot be served. */
const LABEL = /^(\d{1,3}|S|!)$/;

/** What the pin named by this image id says, or null for any other id. */
export function badgeLabel(id: string): string | null {
  const label = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : '';
  return LABEL.test(label) ? label : null;
}

/** The pin's pixels, or null where there is no canvas to draw on. */
export function drawBadge(label: string | number): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) return null;

  // Contact shadow under the tip.
  context.beginPath();
  context.ellipse(CENTER_X, TIP_Y, 11, 4, 0, 0, 2 * Math.PI);
  context.fillStyle = 'rgba(15, 35, 25, 0.28)';
  context.fill();

  // The head, drawn into a tail that comes to a point.
  context.beginPath();
  context.arc(CENTER_X, HEAD_Y, HEAD_R, Math.PI * 0.8, Math.PI * 0.2);
  context.bezierCurveTo(CENTER_X + 17, HEAD_Y + 29, CENTER_X + 5, TIP_Y - 15, CENTER_X, TIP_Y);
  context.bezierCurveTo(CENTER_X - 5, TIP_Y - 15, CENTER_X - 17, HEAD_Y + 29, CENTER_X - 22, HEAD_Y + 16);
  context.closePath();
  context.fillStyle = COLOR;
  context.fill();
  context.lineWidth = 2.5;
  context.strokeStyle = RIM;
  context.stroke();

  // A white disc holds the label.
  context.beginPath();
  context.arc(CENTER_X, HEAD_Y, 18, 0, 2 * Math.PI);
  context.fillStyle = '#ffffff';
  context.fill();
  context.fillStyle = RIM;
  context.font = `700 ${String(label).length > 1 ? 21 : 25}px "Space Grotesk Variable", system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(label), CENTER_X, HEAD_Y + 1.5);
  return context.getImageData(0, 0, WIDTH, HEIGHT);
}
