// A vehicle on the map: a round badge in its route's colour with a bus or a train drawn in it, and under it a pointer
// whose tip shows which way it is going. The badge stays upright while the pointer turns, so the bus never lies on its
// side. Both are drawn on demand from their ids, so they need no sprite and come in any route's colour.

export const VEHICLE_PIXEL_RATIO = 2;
/** The badge, in image pixels; the pointer is larger, so its tip shows beyond the badge. */
const BADGE = 44;
const POINTER = 72;

export type VehicleGlyph = 'bus' | 'train';

const PREFIX = 'vehicle:';
const HEADING = 'vehicle-heading:';
const HEX = /^[0-9a-f]{6}$/i;

/** A colour as six hex digits: "#abc" written out in full; anything else as the fallback. */
const hex = (color: string, fallback = '14513f') => {
  let plain = color.replace('#', '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(plain)) plain = [...plain].map((digit) => digit + digit).join('');
  return HEX.test(plain) ? plain : fallback;
};

/** The badge's id, for a route of this colour and ink. */
export const vehicleIconId = (glyph: VehicleGlyph, color: string, ink: string) =>
  `${PREFIX}${glyph}:${hex(color)}:${hex(ink, 'ffffff')}`;

/** The pointer's id, for a route of this colour. */
export const vehicleHeadingId = (color: string) => `${HEADING}${hex(color)}`;

function canvas(size: number): CanvasRenderingContext2D | null {
  const element = document.createElement('canvas');
  element.width = size;
  element.height = size;
  return element.getContext('2d');
}

function drawBadge(glyph: VehicleGlyph, color: string, ink: string): ImageData | null {
  const context = canvas(BADGE);
  if (!context) return null;
  const middle = BADGE / 2;
  context.beginPath();
  context.arc(middle, middle, middle - 1, 0, 2 * Math.PI);
  context.fillStyle = '#ffffff';
  context.fill();
  context.beginPath();
  context.arc(middle, middle, middle - 4, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();

  context.fillStyle = ink;
  context.strokeStyle = ink;
  if (glyph === 'bus') {
    // Body, windscreen, lights and wheels.
    context.beginPath();
    context.roundRect(13.5, 11, 17, 18.5, 3.5);
    context.fill();
    context.fillStyle = color;
    context.fillRect(15.5, 14, 13, 7);
    context.beginPath();
    context.arc(17.3, 25.6, 1.6, 0, 2 * Math.PI);
    context.arc(26.7, 25.6, 1.6, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = ink;
    context.fillRect(15, 29, 3.2, 3);
    context.fillRect(25.8, 29, 3.2, 3);
  } else {
    // A rounded car, its window and lights, on two legs to the rails.
    context.beginPath();
    context.roundRect(14, 10, 16, 19, 5);
    context.fill();
    context.fillStyle = color;
    context.fillRect(16.5, 13.5, 11, 6.5);
    context.beginPath();
    context.arc(18.2, 24.5, 1.6, 0, 2 * Math.PI);
    context.arc(25.8, 24.5, 1.6, 0, 2 * Math.PI);
    context.fill();
    context.lineWidth = 2.2;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(17.5, 29.5);
    context.lineTo(14.5, 34);
    context.moveTo(26.5, 29.5);
    context.lineTo(29.5, 34);
    context.stroke();
  }
  return context.getImageData(0, 0, BADGE, BADGE);
}

/** A disc the size of the badge with a tip at the top, in the route's colour, edged in white. */
function drawPointer(color: string): ImageData | null {
  const context = canvas(POINTER);
  if (!context) return null;
  const middle = POINTER / 2;
  const radius = BADGE / 2 - 1;
  const shape = () => {
    context.beginPath();
    // From the tip, down one side to the disc, round it, and back up to the tip.
    const spread = 0.55;
    context.moveTo(middle, 3.5);
    context.arc(middle, middle, radius, -Math.PI / 2 + spread, -Math.PI / 2 - spread + 2 * Math.PI);
    context.closePath();
  };
  shape();
  context.lineJoin = 'round';
  context.lineWidth = 5;
  context.strokeStyle = '#ffffff';
  context.stroke();
  shape();
  context.fillStyle = color;
  context.fill();
  return context.getImageData(0, 0, POINTER, POINTER);
}

/** The image an id names, or null for an id not of a vehicle, or where there is no canvas. */
export function drawVehicle(id: string): ImageData | null {
  if (id.startsWith(HEADING)) {
    const color = id.slice(HEADING.length);
    return HEX.test(color) ? drawPointer(`#${color}`) : null;
  }
  if (!id.startsWith(PREFIX)) return null;
  const [glyph, color = '', ink = ''] = id.slice(PREFIX.length).split(':');
  if ((glyph !== 'bus' && glyph !== 'train') || !HEX.test(color) || !HEX.test(ink)) return null;
  return drawBadge(glyph, `#${color}`, `#${ink}`);
}
