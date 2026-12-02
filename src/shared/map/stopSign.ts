// A transit stop on the map: a small blue sign with a white bus, drawn on demand, so it needs no sprite from the
// basemap and looks the same on every map style.

export const STOP_SIGN_ID = 'stop-sign';
export const STOP_SIGN_PIXEL_RATIO = 2;
const SIZE = 30;

/** The sign's pixels, or null where there is no canvas to draw on. */
export function drawStopSign(): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) return null;

  // A white edge, so the sign stands out on dark roads and on the blue of water alike.
  context.beginPath();
  context.roundRect(1, 1, SIZE - 2, SIZE - 2, 8);
  context.fillStyle = '#ffffff';
  context.fill();
  context.beginPath();
  context.roundRect(3.5, 3.5, SIZE - 7, SIZE - 7, 6);
  context.fillStyle = '#1f5fa8';
  context.fill();

  // The bus: body, windscreen and wheels.
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.roundRect(9, 8, 12, 12.5, 2.5);
  context.fill();
  context.fillStyle = '#1f5fa8';
  context.fillRect(10.5, 10, 9, 4.5);
  context.beginPath();
  context.arc(11.8, 17.6, 1.1, 0, 2 * Math.PI);
  context.arc(18.2, 17.6, 1.1, 0, 2 * Math.PI);
  context.fill();
  context.fillStyle = '#ffffff';
  context.fillRect(10.2, 20.5, 2.2, 1.8);
  context.fillRect(17.6, 20.5, 2.2, 1.8);
  return context.getImageData(0, 0, SIZE, SIZE);
}
