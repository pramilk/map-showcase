// Draws the picture for the article on the outline game: the same countries on a world map, and each on a map of its own.
//   node scripts/generate-outline-figure.mjs
import { readFileSync } from 'node:fs';
import { geoAzimuthalEqualArea, geoCentroid, geoEquirectangular, geoPath } from 'd3-geo';
import sharp from 'sharp';

const source = readFileSync('src/shared/world/worldCountries110m.ts', 'utf8');
const literal = /WORLD_COUNTRIES[^=]*=\s*(\[[\s\S]*\]);?\s*$/.exec(source)?.[1];
if (!literal) throw new Error('The countries could not be read.');
const ring = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
const countries = new Function(`return ${literal}`)().map((country) => ({
  name: country.name,
  shape: { type: 'MultiPolygon', coordinates: country.polygons.map((rings) => rings.map(ring)) },
}));
const find = (name) => countries.find((country) => country.name === name);

const CHOSEN = ['Russia', 'Chile', 'Fiji'];
const W = 760;
const H = 330;
const COL = 240;
const ink = '#16221c';
const muted = '#55655d';
const land = '#bfcdb6';
const accent = '#14513f';

const label = (x, y, size, weight, fill, body, anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${body}</text>`;

// The world map is one map for every place: the countries come out as small, stretched shapes where it happens to put them.
const world = geoEquirectangular().fitExtent(
  [
    [10, 56],
    [W - 10, 150],
  ],
  { type: 'Sphere' },
);
const worldPath = geoPath(world);
const parts = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
  `<rect width="${W}" height="${H}" rx="14" fill="#f3f6f4"/>`,
  label(W / 2, 30, 15, 700, ink, 'The same three countries, drawn two ways'),
  `<path d="${worldPath({ type: 'Sphere' })}" fill="#dbe9f2"/>`,
  ...countries.map(({ shape }) => `<path d="${worldPath(shape)}" fill="${land}" stroke="#8aa0b0" stroke-width="0.3"/>`),
  ...CHOSEN.map((name) => `<path d="${worldPath(find(name).shape)}" fill="${accent}"/>`),
  label(W / 2, 168, 12.5, 600, muted, 'On one map of the world: small, and stretched wherever it happens to be'),
];

CHOSEN.forEach((name, i) => {
  const { shape } = find(name);
  const [lon, lat] = geoCentroid(shape);
  const left = 20 + i * (COL + 20);
  const projection = geoAzimuthalEqualArea()
    .rotate([-lon, -lat])
    .fitExtent(
      [
        [left + 12, 184],
        [left + COL - 12, 292],
      ],
      shape,
    );
  parts.push(
    `<path d="${geoPath(projection)(shape)}" fill="${accent}" stroke="${accent}" stroke-linejoin="round"/>`,
    label(left + COL / 2, 314, 13, 700, ink, name),
  );
});
parts.push('</svg>');

await sharp(Buffer.from(parts.join('')))
  .webp({ quality: 82 })
  .toFile('public/blog-media/outline-fitting.webp');
console.log('outline-fitting.webp');
