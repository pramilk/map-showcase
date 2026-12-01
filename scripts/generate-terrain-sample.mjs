// Draws the heights held in the sample terrain tile as a shaded picture, for the elevation article. The tile itself
// is a copy of https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/331/721.png
import sharp from 'sharp';

const source = 'public/blog-media/data/terrain-11-331-721.png';
const { data, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const heights = Float32Array.from(
  { length: width * height },
  (_, i) => data[i * 3] * 256 + data[i * 3 + 1] + data[i * 3 + 2] / 256 - 32768,
);
const [low, high] = heights.reduce(([a, b], h) => [Math.min(a, h), Math.max(b, h)], [Infinity, -Infinity]);
const at = (x, y) => heights[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
/** Ground metres across one pixel of this tile. */
const METRES_PER_PIXEL = 52;

const shaded = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const east = (at(x + 1, y) - at(x - 1, y)) / (2 * METRES_PER_PIXEL);
    const south = (at(x, y + 1) - at(x, y - 1)) / (2 * METRES_PER_PIXEL);
    // Lit from the north-west.
    const light = Math.max(0.35, Math.min(1.25, 0.85 + 0.45 * (east + south)));
    const t = (at(x, y) - low) / (high - low);
    const base = [90 + 165 * t, 130 + 125 * t, 100 + 155 * t];
    base.forEach((value, channel) => {
      shaded[(y * width + x) * 3 + channel] = Math.min(255, Math.round(value * light));
    });
  }
}
await sharp(shaded, { raw: { width, height, channels: 3 } })
  .resize(512, 512)
  .webp({ quality: 82 })
  .toFile('public/blog-media/terrain-sample-shaded.webp');
console.log('lowest', Math.round(low), 'm, highest', Math.round(high), 'm');
