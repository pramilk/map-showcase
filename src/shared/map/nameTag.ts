// Name tags for the map: a white pill with a coloured dot and a name, drawn on demand as an image, so that they need
// no font files from the basemap and show on every map style, the private one included.

const PREFIX = 'tag-';
export const TAG_PIXEL_RATIO = 2;
const HEIGHT = 44;
const PAD = 14;
const DOT = 7;
const FONT = `600 24px "Inter Variable", system-ui, sans-serif`;
/** Long names are cut, so a tag never covers the country it names. */
const MAX_CHARACTERS = 32;

/** The image id of a tag that says `name`, with a dot of `color` (#rrggbb). */
export const tagId = (name: string, color: string) =>
  `${PREFIX}${color.replace('#', '')}-${encodeURIComponent(name.slice(0, MAX_CHARACTERS))}`;

/** What a tag image id says, or null for any other id. */
export function tagOf(id: string): { name: string; color: string } | null {
  const match = /^tag-([0-9a-f]{6})-(.+)$/i.exec(id);
  if (!match) return null;
  try {
    return { color: `#${match[1]}`, name: decodeURIComponent(match[2] as string) };
  } catch {
    return null;
  }
}

/** The tag's pixels, or null where there is no canvas to draw on. */
export function drawTag({ name, color }: { name: string; color: string }): ImageData | null {
  const measure = document.createElement('canvas').getContext('2d');
  if (!measure) return null;
  measure.font = FONT;
  const width = Math.ceil(PAD + DOT * 2 + 9 + measure.measureText(name).width + PAD + 4);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = HEIGHT + 4;
  const context = canvas.getContext('2d');
  if (!context) return null;

  // A soft shadow under a white pill with a thin edge in the country's colour.
  context.shadowColor = 'rgba(15, 35, 25, 0.25)';
  context.shadowBlur = 4;
  context.shadowOffsetY = 1.5;
  context.beginPath();
  context.roundRect(2, 1, width - 4, HEIGHT, HEIGHT / 2);
  context.fillStyle = '#ffffff';
  context.fill();
  context.shadowColor = 'transparent';
  context.lineWidth = 2;
  context.strokeStyle = color;
  context.stroke();

  context.beginPath();
  context.arc(2 + PAD + DOT, 1 + HEIGHT / 2, DOT, 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();

  context.font = FONT;
  context.fillStyle = '#14201a';
  context.textBaseline = 'middle';
  context.fillText(name, 2 + PAD + DOT * 2 + 9, 1 + HEIGHT / 2 + 1);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}
