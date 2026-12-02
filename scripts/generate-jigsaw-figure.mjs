// Draws the picture for the article on the jigsaw: how one edge is built, and six pieces cut from one picture, pulled
// apart a little so that it can be seen how each tab fits its blank. It uses the game's own cutting code.
//   node scripts/generate-jigsaw-figure.mjs
import { build } from 'esbuild';
import sharp from 'sharp';

const bundle = await build({
  entryPoints: ['src/features/jigsaw/domain/cutting.ts'],
  bundle: true,
  format: 'esm',
  write: false,
});
const { cutEdges, edgeCurves, piecePath, seeded } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
);

const W = 780;
const H = 330;
const ink = '#16221c';
const muted = '#55655d';
const label = (x, y, size, weight, fill, body, anchor = 'middle') =>
  `<text x="${x}" y="${y}" font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${body}</text>`;

const parts = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
  `<rect width="${W}" height="${H}" rx="14" fill="#f3f6f4"/>`,
];

// --- Left: one edge, in its pieces of curve ----------------------------------------------------------
const colours = ['#8aa0b0', '#d0551a', '#14513f', '#14513f', '#14513f', '#14513f', '#d0551a', '#8aa0b0'];
const curves = edgeCurves(0, 0, 240, 0, { x: 0, y: -1 }, { sign: 1, shift: 0, size: 1 });
const ox = 40;
const oy = 205;
parts.push(label(160, 34, 15, 700, ink, 'One edge'));
curves.forEach(([x0, y0, x1, y1, x2, y2, x3, y3], i) => {
  parts.push(
    `<path d="M${ox + x0} ${oy + y0}C${ox + x1} ${oy + y1} ${ox + x2} ${oy + y2} ${ox + x3} ${oy + y3}" fill="none" stroke="${colours[i % colours.length]}" stroke-width="3.2" stroke-linecap="round"/>`,
  );
});
parts.push(
  label(160, 240, 12.5, 600, muted, 'a straight run, a smooth shoulder, a round knob,'),
  label(160, 258, 12.5, 600, muted, 'the shoulder again, and a straight run'),
  `<line x1="${ox}" y1="${oy + 34}" x2="${ox + 240}" y2="${oy + 34}" stroke="#a9bccb" stroke-width="1" stroke-dasharray="4 3"/>`,
  label(160, 308, 11.5, 500, muted, 'The knob is round, on a narrower neck.'),
);

// --- Right: six pieces, pulled apart ----------------------------------------------------------------
const grid = { columns: 3, rows: 2, pieces: 6 };
const [cw, ch] = [88, 88];
const edges = cutEdges(grid, seeded(11));
const tints = ['#bcd3e6', '#e6c9b0', '#c6dcbc', '#e3d5a8', '#d3c0e0', '#b9dbd5'];
const gap = 20;
parts.push(label(560, 34, 15, 700, ink, 'Six pieces from one picture, pulled apart'));
let n = 0;
for (let row = 0; row < grid.rows; row++) {
  for (let column = 0; column < grid.columns; column++) {
    const x = 420 + column * (cw + gap) + 8;
    const y = 62 + row * (ch + gap + 26);
    const d = piecePath(column, row, cw, ch, edges, { x: column * cw - x, y: row * ch - y });
    parts.push(
      `<path d="${d}" fill="${tints[n++ % tints.length]}" stroke="#16221c" stroke-width="1.4" stroke-linejoin="round"/>`,
    );
  }
}
parts.push(
  label(560, 308, 11.5, 500, muted, 'Where one piece has a knob, its neighbour has the same shape as a hollow.'),
  '</svg>',
);

await sharp(Buffer.from(parts.join('')))
  .webp({ quality: 82 })
  .toFile('public/blog-media/jigsaw-cutting.webp');
console.log('jigsaw-cutting.webp');
