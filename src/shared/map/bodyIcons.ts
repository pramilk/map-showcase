// The sun and the moon as map icons, drawn on demand like the numbered pins so that they need no image files and survive
// style changes. The moon is drawn in its phase.

const PREFIX = 'body-';
export const BODY_PIXEL_RATIO = 2;
/** The moon's phase is drawn in steps of this many degrees, which is finer than the eye can tell on a small icon. */
const PHASE_STEP = 15;
const PHASES = 360 / PHASE_STEP;

const SUN_SIZE = 104;
const MOON_SIZE = 80;

const mod = (value: number, divisor: number) => ((value % divisor) + divisor) % divisor;

/** The icon of the sun. */
export const SUN_ICON = `${PREFIX}sun`;

/** The icon of the moon at this phase angle: 0 is new, 90 first quarter, 180 full, 270 last quarter. */
export const moonIcon = (phaseAngle: number): string =>
  `${PREFIX}moon-${Math.round(mod(phaseAngle, 360) / PHASE_STEP) % PHASES}`;

/** What the icon with this id shows: the sun, or the moon at a phase angle; null for any other id. */
export function bodyOf(id: string): { kind: 'sun' } | { kind: 'moon'; phaseAngle: number } | null {
  if (id === SUN_ICON) return { kind: 'sun' };
  const match = new RegExp(`^${PREFIX}moon-(\\d{1,2})$`).exec(id);
  const step = match ? Number(match[1]) : -1;
  return step >= 0 && step < PHASES ? { kind: 'moon', phaseAngle: step * PHASE_STEP } : null;
}

function drawSun(context: CanvasRenderingContext2D): void {
  const middle = SUN_SIZE / 2;
  // A soft glow.
  const glow = context.createRadialGradient(middle, middle, 8, middle, middle, middle);
  glow.addColorStop(0, 'rgba(255, 194, 26, 0.55)');
  glow.addColorStop(1, 'rgba(255, 194, 26, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, SUN_SIZE, SUN_SIZE);

  // Twelve rays, long and short in turn.
  context.lineCap = 'round';
  context.strokeStyle = '#f08c00';
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const [from, to] = i % 2 === 0 ? [21, 34] : [21, 29];
    context.lineWidth = i % 2 === 0 ? 5 : 4;
    context.beginPath();
    context.moveTo(middle + Math.cos(angle) * from, middle + Math.sin(angle) * from);
    context.lineTo(middle + Math.cos(angle) * to, middle + Math.sin(angle) * to);
    context.stroke();
  }

  // The disc, lighter at its upper left.
  const disc = context.createRadialGradient(middle - 6, middle - 7, 2, middle, middle, 18);
  disc.addColorStop(0, '#ffe680');
  disc.addColorStop(1, '#ffb400');
  context.beginPath();
  context.arc(middle, middle, 17, 0, 2 * Math.PI);
  context.fillStyle = disc;
  context.fill();
  context.lineWidth = 2.5;
  context.strokeStyle = '#f08c00';
  context.stroke();
}

function drawMoon(context: CanvasRenderingContext2D, phaseAngle: number): void {
  const middle = MOON_SIZE / 2;
  const radius = 22;
  const angle = mod(phaseAngle, 360);
  const illumination = (1 - Math.cos((angle * Math.PI) / 180)) / 2;
  // A soft glow.
  const glow = context.createRadialGradient(middle, middle, radius * 0.6, middle, middle, middle);
  glow.addColorStop(0, 'rgba(232, 230, 216, 0.5)');
  glow.addColorStop(1, 'rgba(232, 230, 216, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, MOON_SIZE, MOON_SIZE);

  // The dark side, then the lit side over it.
  context.beginPath();
  context.arc(middle, middle, radius, 0, 2 * Math.PI);
  context.fillStyle = '#434b6a';
  context.fill();

  if (illumination > 0.005) {
    // A waxing moon is lit on its right. The edge of the light is the half circle on that side, closed by half an
    // ellipse that bulges out for a crescent and in for a gibbous moon.
    const waxing = angle < 180;
    const width = radius * Math.abs(1 - 2 * illumination);
    const crescent = illumination < 0.5;
    context.beginPath();
    context.arc(middle, middle, radius, -Math.PI / 2, Math.PI / 2, !waxing);
    context.ellipse(middle, middle, Math.max(width, 0.01), radius, 0, Math.PI / 2, -Math.PI / 2, crescent === waxing);
    context.closePath();
    context.fillStyle = '#f1efe2';
    context.fill();
  }

  context.beginPath();
  context.arc(middle, middle, radius, 0, 2 * Math.PI);
  context.lineWidth = 2.5;
  context.strokeStyle = '#2d3454';
  context.stroke();
}

/** The icon's pixels, or null for an id that is not a body's, or where there is no canvas to draw on. */
export function drawBody(id: string): ImageData | null {
  const body = bodyOf(id);
  if (!body) return null;
  const size = body.kind === 'sun' ? SUN_SIZE : MOON_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  if (body.kind === 'sun') drawSun(context);
  else drawMoon(context, body.phaseAngle);
  return context.getImageData(0, 0, size, size);
}
