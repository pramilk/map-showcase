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
/** Priority pins differ in colour and shape (the --priority token), so they are told apart at a glance. */
const PRIORITY_COLOR = '#14513f';
const PRIORITY_RIM = '#0a2d23';

/** A start is deep blue with a house, so it is not mistaken for a stop (the --start token in the list's marker). */
const START_COLOR = '#1f3a5f';
const START_RIM = '#102340';

export const badgeId = (label: string | number) => `${PREFIX}${label}`;

/** Ends a label whose pin also carries a flag. */
export const PRIORITY_MARK = '*';
/** Pins say a number, "S" for a start, "A" and "B" for the ends of a trip, or "!" for a place that cannot be served; any may be flagged. */
const LABEL = /^(\d{1,3}|S|A|B|!)\*?$/;

/** What the pin named by this image id says, or null for any other id. */
export function badgeLabel(id: string): string | null {
  const label = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : '';
  return LABEL.test(label) ? label : null;
}

/** A rounded square, narrowing to the same tip as the round pin. */
function squareHead(context: CanvasRenderingContext2D): void {
  const [left, right, top, bottom, corner] = [
    CENTER_X - HEAD_R,
    CENTER_X + HEAD_R,
    HEAD_Y - HEAD_R,
    HEAD_Y + HEAD_R,
    10,
  ];
  context.moveTo(left + corner, top);
  context.arcTo(right, top, right, bottom, corner);
  context.arcTo(right, bottom, CENTER_X, bottom, corner);
  context.lineTo(CENTER_X + 9, bottom);
  context.lineTo(CENTER_X, TIP_Y);
  context.lineTo(CENTER_X - 9, bottom);
  context.arcTo(left, bottom, left, top, corner);
  context.arcTo(left, top, right, top, corner);
}

/** An orange disc with a white flag at the pin's shoulder. */
function drawFlag(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.arc(WIDTH - 14, 14, 13, 0, 2 * Math.PI);
  context.fillStyle = COLOR;
  context.fill();
  context.lineWidth = 2;
  context.strokeStyle = '#ffffff';
  context.stroke();
  context.beginPath();
  context.moveTo(WIDTH - 18, 21);
  context.lineTo(WIDTH - 18, 8);
  context.stroke();
  context.beginPath();
  context.moveTo(WIDTH - 18, 8);
  context.lineTo(WIDTH - 7, 8);
  context.lineTo(WIDTH - 10, 11.5);
  context.lineTo(WIDTH - 7, 15);
  context.lineTo(WIDTH - 18, 15);
  context.closePath();
  context.fillStyle = '#ffffff';
  context.fill();
}

/** A small house in the white disc: the place a run sets off from. */
function drawHouse(context: CanvasRenderingContext2D): void {
  context.beginPath();
  context.moveTo(CENTER_X, 18.5);
  context.lineTo(CENTER_X + 13.5, 30.5);
  context.lineTo(CENTER_X + 9.5, 30.5);
  context.lineTo(CENTER_X + 9.5, 44.5);
  context.lineTo(CENTER_X - 9.5, 44.5);
  context.lineTo(CENTER_X - 9.5, 30.5);
  context.lineTo(CENTER_X - 13.5, 30.5);
  context.closePath();
  context.fillStyle = START_RIM;
  context.fill();
  context.fillStyle = '#ffffff';
  context.fillRect(CENTER_X - 3, 36, 6, 8.5);
}

/** The pin's pixels, or null where there is no canvas to draw on. */
export function drawBadge(badge: string | number): ImageData | null {
  const flagged = String(badge).endsWith(PRIORITY_MARK);
  const label = flagged ? String(badge).slice(0, -1) : String(badge);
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

  const start = label === 'S' || label === 'A';
  const rim = flagged ? PRIORITY_RIM : start ? START_RIM : RIM;
  // The head, drawn into a tail that comes to a point: round, or square for a priority.
  context.beginPath();
  if (flagged) squareHead(context);
  else {
    context.arc(CENTER_X, HEAD_Y, HEAD_R, Math.PI * 0.8, Math.PI * 0.2);
    context.bezierCurveTo(CENTER_X + 17, HEAD_Y + 29, CENTER_X + 5, TIP_Y - 15, CENTER_X, TIP_Y);
    context.bezierCurveTo(CENTER_X - 5, TIP_Y - 15, CENTER_X - 17, HEAD_Y + 29, CENTER_X - 22, HEAD_Y + 16);
  }
  context.closePath();
  context.fillStyle = flagged ? PRIORITY_COLOR : start ? START_COLOR : COLOR;
  context.fill();
  context.lineWidth = 2.5;
  context.strokeStyle = rim;
  context.stroke();

  // A white disc holds the label.
  context.beginPath();
  context.arc(CENTER_X, HEAD_Y, 18, 0, 2 * Math.PI);
  context.fillStyle = '#ffffff';
  context.fill();
  if (label === 'S') drawHouse(context);
  else {
    context.fillStyle = rim;
    context.font = `700 ${label.length > 1 ? 21 : 25}px "Space Grotesk Variable", system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, CENTER_X, HEAD_Y + 1.5);
  }
  if (flagged) drawFlag(context);
  return context.getImageData(0, 0, WIDTH, HEIGHT);
}
