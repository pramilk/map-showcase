// Draws the animations and the picture of the three surfaces for the articles on map projections, and writes them to
// public/blog-media/. Each animation morphs one projection into another by blending their formulas point by point, so
// that what is seen is how the one rule turns into the other. A still picture is made beside each, for readers who ask
// their browser for less motion.
//   node scripts/generate-projection-animations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import {
  geoCircle,
  geoConicEqualArea,
  geoEqualEarthRaw,
  geoEquirectangularRaw,
  geoGraticule,
  geoMercatorRaw,
  geoPath,
  geoProjection,
} from 'd3-geo';
import {
  geoCylindricalEqualAreaRaw,
  geoMollweideRaw,
  geoRobinsonRaw,
  geoSinusoidalRaw,
  geoWinkel3Raw,
} from 'd3-geo-projection';
import sharp from 'sharp';

const OUT = 'public/blog-media';
const PI = Math.PI;
const RAD = PI / 180;

// The land, from the generated file the site already carries.
const source = readFileSync('src/shared/world/worldLand110m.ts', 'utf8');
const literal = /WORLD_LAND[^=]*=\s*(\[[\s\S]*\]);?\s*$/.exec(source)?.[1];
if (!literal) throw new Error('The land could not be read.');
const ring = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
const LAND = { type: 'MultiPolygon', coordinates: new Function(`return ${literal}`)().map((rings) => rings.map(ring)) };
/** The land with no point nearer a pole than this: Mercator cannot draw the poles themselves. */
const clampLat = (limit) => ({
  type: 'MultiPolygon',
  coordinates: LAND.coordinates.map((rings) =>
    rings.map((r) => r.map(([lon, lat]) => [lon, Math.max(-limit, Math.min(limit, lat))])),
  ),
});

// --- Colours (light, as the blog's other diagrams) -------------------------------------------------------------------
const C = {
  page: '#f3f6f4',
  sea: '#dbe9f2',
  land: '#bfcdb6',
  grid: '#a9bccb',
  edge: '#8aa0b0',
  circle: '#d0551a',
  ink: '#16221c',
  muted: '#55655d',
};

const font = 'font-family="Inter, Arial, sans-serif"';
const text = (x, y, size, weight, fill, body, anchor = 'start') =>
  `<text x="${x}" y="${y}" ${font} font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${body}</text>`;

const circles = () => ({
  type: 'MultiPolygon',
  coordinates: [-60, -30, 0, 30, 60].flatMap((lat) =>
    Array.from(
      { length: 12 },
      (_, i) =>
        geoCircle()
          .center([-165 + i * 30, lat])
          .radius(5)
          .precision(8)().coordinates,
    ),
  ),
});

/** One frame: the sea, the grid, the land and equal circles, with a title and what is kept. */
function frame({ width, height, projection, title, note, land = LAND, extra = '', clip = true }) {
  const path = geoPath(projection);
  const id = 'c';
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${C.page}"/>`,
    clip
      ? `<clipPath id="${id}"><rect x="0" y="0" width="${width}" height="${height}"/></clipPath><g clip-path="url(#${id})">`
      : '<g>',
    `<path d="${path({ type: 'Sphere' }) ?? ''}" fill="${C.sea}"/>`,
    `<path d="${path(geoGraticule().step([15, 15])()) ?? ''}" fill="none" stroke="${C.grid}" stroke-width="0.6"/>`,
    `<path d="${path(land) ?? ''}" fill="${C.land}" stroke="${C.edge}" stroke-width="0.4"/>`,
    `<path d="${path(circles()) ?? ''}" fill="${C.circle}" fill-opacity="0.38" stroke="${C.circle}" stroke-width="0.8"/>`,
    extra,
    `<path d="${path({ type: 'Sphere' }) ?? ''}" fill="none" stroke="${C.edge}" stroke-width="1"/>`,
    '</g>',
    `<rect x="10" y="10" width="${Math.max(title.length, note.length * 0.78) * 8.4 + 22}" height="50" rx="10" fill="#ffffff" fill-opacity="0.9"/>`,
    text(21, 31, 17, 700, C.ink, title),
    text(21, 51, 12.5, 400, C.muted, note),
    '</svg>',
  ];
  return parts.join('');
}

/** A projection whose formula is the blend of two: `t` is 0 for the first and 1 for the second. */
const blend = (a, b, t) => (lambda, phi) => {
  const [ax, ay] = a(lambda, phi);
  const [bx, by] = b(lambda, phi);
  return [ax + (bx - ax) * t, ay + (by - ay) * t];
};

/** The frames of an animation that holds on each named projection and morphs to the next, and back to the first. */
function morphFrames({ stops, width, height, steps, limit }) {
  const frames = [];
  const widthOf = (raw) => raw(PI, 0)[0] * 2;
  const at = (a, b, t, title, note, hold) => {
    const raw = blend(a.raw, b.raw, t);
    const projection = geoProjection(raw)
      .scale(((width - 28) / widthOf(raw)) * 1)
      .translate([width / 2, height / 2 + 24])
      .precision(0.4);
    frames.push({
      svg: frame({ width, height, projection, title, note, land: limit ? clampLat(limit) : LAND }),
      delay: hold ? 1500 : 60,
    });
  };
  stops.forEach((stop, i) => {
    const next = stops[(i + 1) % stops.length];
    at(stop, stop, 0, stop.title, stop.note, true);
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      // From one name to the other, the title says where the morph is going.
      at(stop, next, t, `${stop.title} → ${next.title}`, 'one rule turning into the next', false);
    }
  });
  return frames;
}

async function write(name, frames) {
  const png = await Promise.all(frames.map(({ svg }) => sharp(Buffer.from(svg)).png().toBuffer()));
  const animated = await sharp(png, { join: { animated: true } })
    .webp({ quality: 62, effort: 5, loop: 0, delay: frames.map(({ delay }) => delay) })
    .toBuffer();
  writeFileSync(`${OUT}/${name}.webp`, animated);
  await sharp(png[0]).webp({ quality: 78 }).toFile(`${OUT}/${name}-still.webp`);
  console.log(name, `${frames.length} frames, ${(animated.length / 1024).toFixed(0)} KB`);
}

// --- 1. Cylindrical -------------------------------------------------------------------------------------------------
await write(
  'projection-cylindrical',
  morphFrames({
    width: 640,
    height: 380,
    steps: 7,
    limit: 84,
    stops: [
      { raw: geoEquirectangularRaw, title: 'Equirectangular', note: 'y is the latitude itself' },
      { raw: geoCylindricalEqualAreaRaw(PI / 4), title: 'Gall–Peters', note: 'y = sin φ ÷ cos 45°: equal-area' },
      { raw: geoMercatorRaw, title: 'Mercator', note: 'y = ln tan(45° + φ ÷ 2): conformal' },
    ],
  }),
);

// --- 2. World maps with bending meridians -----------------------------------------------------------------------
await write(
  'projection-world',
  morphFrames({
    width: 640,
    height: 380,
    steps: 5,
    stops: [
      { raw: geoSinusoidalRaw, title: 'Sinusoidal', note: 'x = λ cos φ: equal-area, parallels true to scale' },
      { raw: geoMollweideRaw, title: 'Mollweide', note: 'equal-area, meridians are ellipses' },
      { raw: geoEqualEarthRaw, title: 'Equal Earth', note: 'equal-area, polynomial' },
      { raw: geoRobinsonRaw, title: 'Robinson', note: 'a table chosen by eye' },
      { raw: geoWinkel3Raw, title: 'Winkel tripel', note: 'the average of two maps' },
    ],
  }),
);

// --- 3. Azimuthal: the viewpoint moves in --------------------------------------------------------------------
{
  const width = 520;
  const height = 520;
  const centre = [-40, 35];
  /** q = 0: the viewpoint is infinitely far; q = 0.5: on the far side of the Earth; q = 1: at its centre. */
  const view = (q) => {
    const raw = (lambda, phi) => {
      const k = 1 / (1 - q * (1 - Math.cos(phi) * Math.cos(lambda)));
      return [k * Math.cos(phi) * Math.sin(lambda), k * Math.sin(phi)];
    };
    const cap = 72 * RAD;
    const radius = Math.sin(cap) / (1 - q * (1 - Math.cos(cap)));
    return geoProjection(raw)
      .rotate([-centre[0], -centre[1]])
      .clipAngle(72)
      .scale(210 / radius)
      .translate([width / 2, height / 2 + 14])
      .precision(0.4);
  };
  const named = [
    [0, 'Orthographic', 'viewed from infinitely far away'],
    [0.5, 'Stereographic', 'viewed from the far side of the Earth'],
    [1, 'Gnomonic', 'viewed from the centre of the Earth'],
  ];
  const frames = [];
  const moves = 9;
  named.forEach(([q, title, note], i) => {
    frames.push({ svg: frame({ width, height, projection: view(q), title, note, clip: false }), delay: 1500 });
    const [next] = named[i + 1] ?? [null];
    if (next === null) return;
    for (let k = 1; k <= moves; k++) {
      const here = q + ((next - q) * k) / (moves + 1);
      frames.push({
        svg: frame({
          width,
          height,
          projection: view(here),
          title: `${title} → ${named[i + 1][1]}`,
          note: 'the viewpoint moves in',
          clip: false,
        }),
        delay: 70,
      });
    }
  });
  // And back out.
  for (let k = moves; k >= 1; k--) {
    const here = (k / (moves + 1)) * 1;
    frames.push({
      svg: frame({
        width,
        height,
        projection: view(here),
        title: 'Gnomonic → Orthographic',
        note: 'the viewpoint moves out',
        clip: false,
      }),
      delay: 60,
    });
  }
  await write('projection-azimuthal', frames);
}

// --- 4. Conic: the cone flattens into a plane -----------------------------------------------------------
{
  const width = 640;
  const height = 400;
  const parallel = (phi) => {
    const projection = geoConicEqualArea()
      .parallels([phi, phi])
      .rotate([96, 0])
      .center([0, 40])
      .scale(250)
      .translate([width / 2, height / 2 + 28])
      .precision(0.4);
    // The parallel along which the cone touches the Earth, drawn as the one line with no distortion.
    const line = { type: 'LineString', coordinates: Array.from({ length: 361 }, (_, i) => [-180 + i, phi]) };
    const extra = `<path d="${geoPath(projection)(line) ?? ''}" fill="none" stroke="${C.circle}" stroke-width="2.4"/>`;
    return { projection, extra };
  };
  const notes = (phi) =>
    phi === 0
      ? 'touching along the equator: the cone is a cylinder'
      : phi >= 80
        ? 'nearly flat: it is almost a plane'
        : 'the cone touches along this parallel';
  const frames = [];
  const list = [0, 10, 20, 30, 40, 50, 60, 70, 80];
  for (const phi of list) {
    const { projection, extra } = parallel(phi);
    frames.push({
      svg: frame({ width, height, projection, extra, title: `Cone touching at ${phi}°`, note: notes(phi) }),
      delay: phi % 40 === 0 ? 1400 : 700,
    });
  }
  for (const phi of [...list].reverse().slice(1, -1)) {
    const { projection, extra } = parallel(phi);
    frames.push({
      svg: frame({ width, height, projection, extra, title: `Cone touching at ${phi}°`, note: notes(phi) }),
      delay: 500,
    });
  }
  await write('projection-conic', frames);
}

// --- The three surfaces ---------------------------------------------------------------------------------------
{
  const line = (x1, y1, x2, y2, extra = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.edge}" stroke-width="1.6" ${extra}/>`;
  const sphere = (cx, cy) =>
    `<circle cx="${cx}" cy="${cy}" r="56" fill="${C.sea}" stroke="${C.muted}" stroke-width="1.6"/><ellipse cx="${cx}" cy="${cy}" rx="56" ry="15" fill="none" stroke="${C.grid}" stroke-width="1"/><path d="M${cx} ${cy - 56}a22 56 0 0 1 0 112a22 56 0 0 1 0 -112" fill="none" stroke="${C.grid}" stroke-width="1"/>`;
  const touch = (cx, cy, rx, ry) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${C.circle}" stroke-width="2.6"/>`;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="230" viewBox="0 0 760 230" role="img" aria-label="A sphere inside a cylinder, a cone and a plane that touch it">',
    `<rect width="760" height="230" rx="14" fill="${C.page}"/>`,
    // Cylinder
    line(72, 34, 72, 170),
    line(184, 34, 184, 170),
    `<ellipse cx="128" cy="34" rx="56" ry="11" fill="none" stroke="${C.edge}" stroke-width="1.6"/>`,
    `<ellipse cx="128" cy="170" rx="56" ry="11" fill="none" stroke="${C.edge}" stroke-width="1.6"/>`,
    sphere(128, 102),
    touch(128, 102, 56, 15),
    text(128, 208, 15, 700, C.ink, 'Cylinder', 'middle'),
    // Cone
    line(380, 12, 380 - 98, 172),
    line(380, 12, 380 + 98, 172),
    `<ellipse cx="380" cy="172" rx="98" ry="13" fill="none" stroke="${C.edge}" stroke-width="1.6"/>`,
    sphere(380, 116),
    touch(380, 88, 47, 7),
    text(380, 208, 15, 700, C.ink, 'Cone', 'middle'),
    // Plane
    `<path d="M536 160 L690 160 L722 180 L504 180 Z" fill="${C.page}" stroke="${C.edge}" stroke-width="1.6"/>`,
    sphere(613, 104),
    `<circle cx="613" cy="160" r="5" fill="${C.circle}"/>`,
    text(613, 208, 15, 700, C.ink, 'Plane', 'middle'),
    '</svg>',
  ].join('');
  writeFileSync(`${OUT}/projection-surfaces.svg`, svg);
  console.log('projection-surfaces.svg');
}
