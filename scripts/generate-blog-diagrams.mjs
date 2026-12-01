// Draws the diagrams of the blog articles into public/blog-media/. Run with `node scripts/generate-blog-diagrams.mjs`
// after changing one. Each has its own light background, so it reads the same in the light and dark themes.
import { writeFileSync } from 'node:fs';

const INK = '#14231e';
const MUTED = '#52625b';
const LINE = '#c5d2cb';
const GREEN = '#14513f';
const ORANGE = '#c2490f';
const WASH = '#f6dccd';
const WIDTH = 640;

const xml = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;');
const text = (x, y, value, { size = 14, color = INK, weight = 400, anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${xml(value)}</text>`;
const rect = (x, y, w, h, { fill = '#fff', stroke = LINE, rx = 6 } = {}) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
const path = (d, { stroke = INK, width = 2, fill = 'none', dash = '' } = {}) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${dash && ` stroke-dasharray="${dash}"`}/>`;
const dot = (x, y, r = 5, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const points = (list) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

function draw(name, title, height, parts) {
  writeFileSync(
    new URL(`../public/blog-media/${name}.svg`, import.meta.url),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" font-family="system-ui, sans-serif">
<title>${xml(title)}</title>
<rect width="${WIDTH}" height="${height}" rx="12" fill="#eef2f0"/>
${parts.flat(Number.POSITIVE_INFINITY).join('\n')}
</svg>
`,
  );
}

// A great circle and a line of constant bearing, from Seattle to London, drawn in Mercator.
{
  const radians = Math.PI / 180;
  const project = (lat, lon) => [
    ((lon + 150) / 170) * WIDTH,
    250 - (Math.log(Math.tan(Math.PI / 4 + (lat * radians) / 2)) - 0.55) * 135,
  ];
  const vector = (lat, lon) => [
    Math.cos(lat * radians) * Math.cos(lon * radians),
    Math.cos(lat * radians) * Math.sin(lon * radians),
    Math.sin(lat * radians),
  ];
  const [from, to] = [
    [47.61, -122.33],
    [51.51, -0.13],
  ];
  const [a, b] = [vector(...from), vector(...to)];
  const angle = Math.acos(a.reduce((sum, value, i) => sum + value * b[i], 0));
  const great = Array.from({ length: 65 }, (_, i) => {
    const t = i / 64;
    const [x, y, z] = a.map(
      (value, k) => (Math.sin((1 - t) * angle) * value + Math.sin(t * angle) * b[k]) / Math.sin(angle),
    );
    return project(Math.atan2(z, Math.hypot(x, y)) / radians, Math.atan2(y, x) / radians);
  });
  const [start, end] = [project(...from), project(...to)];
  draw('distance-great-circle', 'The shortest path from Seattle to London curves north on a flat map', 300, [
    [-120, -90, -60, -30, 0].map((lon) => path(`M${project(0, lon)[0]} 16V284`, { stroke: LINE, width: 1 })),
    [40, 50, 60, 70].map((lat) => [
      path(`M16 ${project(lat, 0)[1]}H624`, { stroke: LINE, width: 1 }),
      text(18, project(lat, 0)[1] - 4, `${lat}° N`, { size: 11, color: MUTED }),
    ]),
    path(points([start, end]), { stroke: MUTED, dash: '6 6' }),
    path(points(great), { stroke: ORANGE, width: 3 }),
    dot(...start, 6, GREEN),
    dot(...end, 6, GREEN),
    text(start[0], start[1] + 22, 'Seattle', { anchor: 'middle', weight: 700 }),
    text(end[0], end[1] + 22, 'London', { anchor: 'middle', weight: 700 }),
    text(320, great[32][1] - 12, 'Shortest path (great circle): about 7,700 km', {
      anchor: 'middle',
      color: ORANGE,
      weight: 700,
    }),
    text(320, start[1] + 30, 'Straight on the map: longer on the ground', { anchor: 'middle', color: MUTED }),
  ]);
}

// How one routing tile is laid out.
{
  const parts = [
    ['Header', '48 bytes: version, counts, position'],
    ['Node positions', 'differences from the previous node'],
    ['First edge of each node', 'edges of node i form one range'],
    ['Edge targets', 'offset to a node, or a table entry'],
    ['Lengths', '16 bits each'],
    ['Access, speeds, hills, bearings', '1 byte each, one array per property'],
    ['Turn restrictions', 'arriving and leaving edge'],
  ];
  draw('distance-tile-layout', 'The layout of one road tile: a header, then one array for each property', 332, [
    text(20, 28, 'One tile, after unzipping', { weight: 700 }),
    parts.map(([name, note], i) => [
      rect(20, 42 + i * 40, 600, 34, { fill: i === 0 ? WASH : '#fff' }),
      text(34, 64 + i * 40, name, { weight: 700 }),
      text(606, 64 + i * 40, note, { anchor: 'end', color: MUTED }),
    ]),
  ]);
}

// How a height is written in a pixel.
draw('elevation-pixel', 'A pixel with red 131, green 232 and blue 0 means a height of 1000 metres', 190, [
  rect(30, 40, 110, 110, { fill: 'rgb(131,232,0)', stroke: INK }),
  text(85, 172, 'one pixel', { anchor: 'middle', color: MUTED }),
  [
    ['red', 131, '#a8281c'],
    ['green', 232, '#1d6b3a'],
    ['blue', 0, '#1f5fa8'],
  ].map(([name, value, color], i) => [
    rect(170, 40 + i * 38, 120, 32),
    text(182, 61 + i * 38, name, { color, weight: 700 }),
    text(278, 61 + i * 38, value, { anchor: 'end', weight: 700 }),
  ]),
  text(320, 80, '131 × 256  +  232  +  0 ÷ 256', { size: 18 }),
  text(320, 112, '=  33,768', { size: 18 }),
  text(320, 144, '33,768 − 32,768  =  1,000 m', { size: 18, weight: 700, color: ORANGE }),
]);

// From a path to a profile with its climb, in four steps.
{
  const heights = [120, 135, 168, 210, 205, 207, 204, 250, 305, 280, 230, 232, 229, 262, 240, 190];
  const way = heights.map((_, i) => [40 + i * 37.3, 90 + 34 * Math.sin(i / 2.4)]);
  const base = 260;
  const bar = (height) => base - (height - 100) * 0.55;
  const profile = heights.map((height, i) => [way[i][0], bar(height)]);
  const counted = [];
  let last = heights[0];
  let climb = 0;
  for (const [i, height] of heights.entries()) {
    if (i && Math.abs(height - last) >= 3) {
      if (height > last) {
        climb += height - last;
        counted.push(path(points([profile[i - 1], profile[i]]), { stroke: ORANGE, width: 5 }));
      }
      last = height;
    }
  }
  const hills = [1, 2, 3].map((ring) =>
    path(`M${60 + ring * 22} 150C${160} ${20 + ring * 14} ${430} ${40 + ring * 16} ${600 - ring * 30} ${130}`, {
      stroke: LINE,
    }),
  );
  const route = path(points(way), { stroke: ORANGE, width: 3 });
  const samples = way.map(([x, y]) => dot(x, y, 4.5, INK));
  const frame = (n, title, parts) => draw(`elevation-steps-${n}`, title, 290, parts);
  frame(1, 'The path between your points, over the terrain', [
    hills,
    route,
    dot(...way[0], 7, GREEN),
    dot(...way.at(-1), 7, GREEN),
  ]);
  frame(2, 'Places spread evenly along the path', [hills, route, samples]);
  frame(3, 'The height read at each place makes the profile', [
    route,
    samples,
    way.map(([x, y], i) => path(`M${x} ${y + 8}V${profile[i][1]}`, { stroke: LINE, dash: '3 4', width: 1.5 })),
    path(`M40 ${base}H600`, { stroke: MUTED, width: 1 }),
    path(points(profile), { stroke: GREEN, width: 3 }),
    profile.map(([x, y]) => dot(x, y, 3.5, GREEN)),
  ]);
  frame(4, 'Climb adds up the rises, ignoring changes under 3 metres', [
    path(`M40 ${base}H600`, { stroke: MUTED, width: 1 }),
    path(points(profile), { stroke: GREEN, width: 3 }),
    counted,
    text(40, 40, `Total climb: ${climb} m`, { size: 20, weight: 700, color: ORANGE }),
    text(40, 62, 'Small wiggles in the flat stretches are noise and are not counted', { color: MUTED }),
  ]);
}

// The parts of a PMTiles file, then reading one tile from it.
{
  const blocks = [
    ['Header', 20, 78],
    ['Root index', 104, 100],
    ['Metadata', 210, 78],
    ['Leaf indexes', 294, 108],
    ['Tile data', 408, 212],
  ];
  const file = (lit = []) =>
    blocks.map(([name, x, w], i) => [
      rect(x, 120, w, 54, { fill: lit.includes(i) ? WASH : '#fff', stroke: lit.includes(i) ? ORANGE : LINE }),
      text(x + w / 2, 152, name, { anchor: 'middle', weight: 700, size: 13 }),
    ]);
  draw('pmtiles-layout', 'A PMTiles file: header, root index, metadata, leaf indexes and tile data', 220, [
    text(20, 40, 'One file on ordinary storage', { weight: 700 }),
    file(),
    path('M20 190H204', { stroke: GREEN, width: 3 }),
    text(20, 208, 'first 16 KB', { color: GREEN, size: 12 }),
    text(620, 208, 'gigabytes', { color: MUTED, size: 12, anchor: 'end' }),
  ]);
  const frame = (n, title, lit, request, note) =>
    draw(`pmtiles-read-${n}`, title, 250, [
      rect(20, 20, 600, 40, { fill: '#14231e', stroke: '#14231e' }),
      `<text x="36" y="46" font-size="15" fill="#fff" font-family="ui-monospace, monospace">${xml(request)}</text>`,
      lit.map((i) => path(`M${blocks[i][1] + blocks[i][2] / 2} 68V108m-5-8 5 8 5-8`, { stroke: ORANGE })),
      file(lit),
      text(20, 214, note),
    ]);
  frame(
    1,
    'Fetch the start of the file once: header and root index',
    [0, 1],
    'Range: bytes=0-16383',
    'The header says where every other part is.',
  );
  frame(
    2,
    'Turn zoom, column and row into a tile ID and look it up',
    [1],
    'zoom 12, column 655, row 1430  →  tile ID',
    'Binary search in the index. No request is needed.',
  );
  frame(
    3,
    'If the entry points to a leaf index, fetch that',
    [3],
    'Range: bytes=… (one leaf index)',
    'Only large archives need this step.',
  );
  frame(
    4,
    'Fetch exactly the bytes of the tile',
    [4],
    'Range: bytes=1048576-1053695',
    'A few kilobytes out of gigabytes. No tile server is involved.',
  );
}

// Roads with arrival times become an area, in four steps.
{
  const cell = 40;
  const columns = 15;
  const rows = 7;
  const [left, top] = [20, 20];
  const centre = (c, r) => [left + c * cell + cell / 2, top + r * cell + cell / 2];
  const times = new Map();
  const add = (c, r, minutes) => times.set(`${c},${r}`, Math.min(minutes, times.get(`${c},${r}`) ?? 99));
  for (let c = 1; c <= 13; c++) add(c, 3, Math.abs(c - 5) * 2);
  for (let r = 1; r <= 5; r++) add(5, r, Math.abs(r - 3) * 3);
  for (let r = 3; r <= 5; r++) add(9, r, 8 + (r - 3) * 3);
  const road = new Map(times);
  const spread = new Map(times);
  for (let pass = 0; pass < 1; pass++) {
    for (const [key, minutes] of [...spread]) {
      const [c, r] = key.split(',').map(Number);
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = `${c + dc},${r + dr}`;
        if (!road.has(next)) spread.set(next, Math.min(spread.get(next) ?? 99, minutes + 2));
      }
    }
  }
  const LIMIT = 10;
  const grid = [
    ...Array.from({ length: columns + 1 }, (_, c) =>
      path(`M${left + c * cell} ${top}v${rows * cell}`, { stroke: LINE, width: 1 }),
    ),
    ...Array.from({ length: rows + 1 }, (_, r) =>
      path(`M${left} ${top + r * cell}h${columns * cell}`, { stroke: LINE, width: 1 }),
    ),
  ];
  const roads = [
    path(points([centre(1, 3), centre(13, 3)]), { stroke: MUTED, width: 6 }),
    path(points([centre(5, 1), centre(5, 5)]), { stroke: MUTED, width: 6 }),
    path(points([centre(9, 3), centre(9, 5)]), { stroke: MUTED, width: 6 }),
    dot(...centre(5, 3), 9, GREEN),
  ];
  const labels = (map) =>
    [...map].map(([key, minutes]) => {
      const [x, y] = centre(...key.split(',').map(Number));
      // On a white disc, so the number reads over the road.
      return [
        `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="${minutes <= LIMIT ? ORANGE : LINE}" stroke-width="1.5"/>`,
        text(x, y + 4.5, minutes, { anchor: 'middle', size: 13, weight: 700, color: minutes <= LIMIT ? INK : MUTED }),
      ];
    });
  const filled = (map, fill) =>
    [...map.keys()].map((key) => {
      const [c, r] = key.split(',').map(Number);
      return rect(left + c * cell, top + r * cell, cell, cell, { fill, stroke: LINE, rx: 0 });
    });
  const inside = new Set([...spread].filter(([, minutes]) => minutes <= LIMIT).map(([key]) => key));
  const outline = [...inside].flatMap((key) => {
    const [c, r] = key.split(',').map(Number);
    const [x, y] = [left + c * cell, top + r * cell];
    return [
      !inside.has(`${c},${r - 1}`) && `M${x} ${y}h${cell}`,
      !inside.has(`${c},${r + 1}`) && `M${x} ${y + cell}h${cell}`,
      !inside.has(`${c - 1},${r}`) && `M${x} ${y}v${cell}`,
      !inside.has(`${c + 1},${r}`) && `M${x + cell} ${y}v${cell}`,
    ].filter(Boolean);
  });
  const frame = (n, title, parts) => draw(`isochrone-shape-${n}`, title, 320, parts);
  frame(1, 'The search gives roads, with the minutes taken to reach them', [roads, labels(road)]);
  frame(2, 'A grid is laid over the roads, and each cell keeps its arrival time', [
    grid,
    filled(road, '#fff'),
    roads,
    labels(road),
  ]);
  frame(3, 'Times spread into neighbouring cells at walking pace', [
    grid,
    filled(spread, '#fff'),
    roads,
    labels(spread),
  ]);
  frame(4, 'The outline of the cells within 10 minutes is the area', [
    grid,
    [...inside].map((key) => {
      const [c, r] = key.split(',').map(Number);
      return rect(left + c * cell, top + r * cell, cell, cell, { fill: WASH, stroke: WASH, rx: 0 });
    }),
    roads,
    path(outline.join(''), { stroke: ORANGE, width: 3 }),
  ]);
}

// Searching from both ends.
{
  const [start, goal] = [
    [170, 140],
    [470, 140],
  ];
  const base = [path(points([start, goal]), { stroke: LINE, dash: '4 6' })];
  const ends = [
    dot(...start, 8, GREEN),
    dot(...goal, 8, ORANGE),
    text(170, 166, 'start', { anchor: 'middle' }),
    text(470, 166, 'goal', { anchor: 'middle' }),
  ];
  const circle = ([x, y], r, color) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" fill-opacity="0.18" stroke="${color}"/>`;
  [50, 100, 150].forEach((r, i) => {
    const title = [
      'A search starts at each end',
      'Both grow, one step each in turn',
      'They meet: together about half the area of one circle',
    ][i];
    draw(`routing-both-ends-${i + 1}`, title, 320, [
      base,
      circle(start, r, GREEN),
      circle(goal, r, ORANGE),
      i === 2
        ? `<circle cx="${start[0]}" cy="${start[1]}" r="300" fill="none" stroke="${MUTED}" stroke-dasharray="5 6"/>${text(478, 40, 'one search alone', { color: MUTED, size: 12 })}`
        : '',
      ends,
    ]);
  });
}

// What contraction adds, and what a landmark tells.
{
  const [a, b, c] = [
    [90, 150],
    [320, 60],
    [550, 150],
  ];
  draw('routing-shortcut', 'Removing node B adds a shortcut from A to C with the same total time', 200, [
    path(points([a, b, c]), { stroke: MUTED, width: 3 }),
    path(points([a, c]), { stroke: ORANGE, width: 3, dash: '8 6' }),
    [
      [a, 'A'],
      [b, 'B'],
      [c, 'C'],
    ].map(([[x, y], name]) => [
      dot(x, y, 14, INK),
      text(x, y + 5, name, { anchor: 'middle', color: '#fff', weight: 700 }),
    ]),
    text(190, 92, '3 min', { anchor: 'middle' }),
    text(450, 92, '4 min', { anchor: 'middle' }),
    text(320, 178, 'shortcut: 7 min', { anchor: 'middle', color: ORANGE, weight: 700 }),
  ]);
  const [from, goal, mark] = [
    [110, 190],
    [390, 130],
    [560, 40],
  ];
  draw(
    'routing-landmark',
    'With known times to a landmark L, the time from here to the goal is at least their difference',
    250,
    [
      path(points([from, mark]), { stroke: GREEN, width: 3 }),
      path(points([goal, mark]), { stroke: ORANGE, width: 3 }),
      path(points([from, goal]), { stroke: MUTED, dash: '6 6' }),
      dot(...from, 8, GREEN),
      dot(...goal, 8, ORANGE),
      dot(...mark, 10, INK),
      text(110, 214, 'here', { anchor: 'middle' }),
      text(390, 156, 'goal', { anchor: 'middle' }),
      text(560, 24, 'landmark L', { anchor: 'middle', weight: 700 }),
      text(290, 92, '30 min', { color: GREEN, weight: 700 }),
      text(482, 108, '12 min', { color: ORANGE, weight: 700 }),
      text(260, 228, 'So here → goal takes at least 30 − 12 = 18 min', { weight: 700 }),
    ],
  );
}

// How the viewer treats a file, in four steps.
{
  const box = (x, y, w, label, on) => [
    rect(x, y, w, 40, { fill: on ? WASH : '#fff', stroke: on ? ORANGE : LINE }),
    text(x + w / 2, y + 25, label, { anchor: 'middle', weight: on ? 700 : 400 }),
  ];
  const formats = ['GeoJSON', 'KML', 'GPX', 'WKT', 'CSV', 'Polyline'];
  const arrow = (from, to, on) => path(points([from, to]), { stroke: on ? ORANGE : LINE, width: on ? 3 : 2 });
  const frame = (step, title) =>
    draw(`geofile-steps-${step}`, title, 330, [
      text(320, 28, title, { anchor: 'middle', weight: 700 }),
      formats.map((name, i) => box(20, 46 + i * 46, 120, name, step === 1 && i === 3)),
      formats.map((_, i) => arrow([140, 66 + i * 46], [250, 181], step === 2)),
      box(250, 161, 140, 'GeoJSON model', step === 2),
      arrow([320, 201], [320, 252], step === 3),
      box(250, 252, 140, 'Checks and fixes', step === 3),
      arrow([390, 181], [490, 111], step === 4),
      arrow([390, 181], [490, 251], step === 4),
      box(490, 91, 130, 'The map', step === 4),
      box(490, 231, 130, 'A new file', step === 4),
      step === 1 && text(170, 300, 'Starts with POINT, LINESTRING…: WKT', { color: ORANGE, anchor: 'middle' }),
    ]);
  frame(1, 'The format is recognised from how the text begins');
  frame(2, 'Each format has a reader that produces the same model');
  frame(3, 'The model is checked, and fixed if you ask');
  frame(4, 'The model is drawn, and written out in another format');
}

draw('geofile-order', 'Longitude comes first; swapped, the second value cannot be a latitude', 230, [
  text(40, 46, 'Right: longitude, then latitude', { weight: 700, color: GREEN }),
  rect(40, 60, 360, 44),
  text(60, 88, '[ -122.3422 ,  47.6097 ]', { size: 18 }),
  text(430, 88, 'Seattle', { color: GREEN, weight: 700 }),
  text(40, 140, 'Wrong: latitude, then longitude', { weight: 700, color: ORANGE }),
  rect(40, 154, 360, 44, { fill: WASH, stroke: ORANGE }),
  text(60, 182, '[ 47.6097 ,  -122.3422 ]', { size: 18 }),
  text(430, 176, 'a latitude of -122', { color: ORANGE, weight: 700 }),
  text(430, 196, 'does not exist', { color: ORANGE }),
]);

{
  const outline = [
    [150, 50],
    [90, 150],
    [180, 240],
    [440, 230],
    [540, 130],
    [440, 40],
    [150, 50],
  ];
  const hole = [
    [250, 110],
    [390, 105],
    [370, 180],
    [260, 175],
    [250, 110],
  ];
  const arrowHead = ([x, y], angle, color) =>
    `<path d="M-9 -7L7 0L-9 7Z" fill="${color}" transform="translate(${x} ${y}) rotate(${angle})"/>`;
  draw('geofile-winding', 'The outline runs counter-clockwise and the hole clockwise', 280, [
    path(`${points(outline)}Z`, { stroke: GREEN, width: 3, fill: '#d8e6de' }),
    path(`${points(hole)}Z`, { stroke: ORANGE, width: 3, fill: '#eef2f0' }),
    arrowHead([120, 100], 121, GREEN),
    arrowHead([310, 235], -2, GREEN),
    arrowHead([490, 85], -138, GREEN),
    arrowHead([320, 107], -2, ORANGE),
    arrowHead([315, 178], 183, ORANGE),
    text(320, 265, 'outline: counter-clockwise', { anchor: 'middle', color: GREEN, weight: 700 }),
    text(320, 145, 'hole: clockwise', { anchor: 'middle', color: ORANGE, weight: 700 }),
  ]);
}

// The pictures of the file format articles and of how the road data is stored.
const code = (x, y, value, color = INK, size = 14) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-family="ui-monospace, Consolas, monospace" xml:space="preserve">${xml(value)}</text>`;
const panel = (x, y, w, h, label, color = LINE) => [
  rect(x, y, w, h, { stroke: color, rx: 10 }),
  text(x + 12, y + 22, label, { weight: 700, color: color === LINE ? INK : color }),
];

draw('format-geojson', 'A feature collection holds features; each has a geometry and properties', 300, [
  panel(20, 16, 600, 268, 'FeatureCollection', GREEN),
  panel(36, 50, 276, 218, 'Feature'),
  panel(328, 50, 276, 218, 'Feature'),
  [36, 328].map((x, i) => [
    panel(x + 12, 82, 252, 80, 'geometry: what and where', ORANGE),
    code(x + 24, 128, i ? '"type": "LineString"' : '"type": "Point"'),
    code(x + 24, 150, i ? '"coordinates": [[…], […]]' : '"coordinates": [-122.34, 47.61]', INK, 13),
    panel(x + 12, 174, 252, 80, 'properties: anything else'),
    code(x + 24, 220, i ? '"name": "Ferry route"' : '"name": "Pike Place"'),
    code(x + 24, 242, i ? '"minutes": 35' : '"kind": "market"'),
  ]),
]);

draw('format-kml', 'A KML file is a tree: folders hold placemarks, which hold a name, a style and a shape', 280, [
  [
    [20, 20, '<kml>'],
    [60, 62, '<Document>'],
    [100, 104, '<Folder>  groups things, can nest'],
    [140, 146, '<Placemark>  one thing on the map'],
    [180, 188, '<name>, <description>, <ExtendedData>'],
    [180, 218, '<styleUrl>  how to draw it'],
    [180, 248, '<Point>, <LineString> or <Polygon>'],
  ].map(([x, y, label], i) => [
    rect(x, y, 620 - x, i > 3 ? 24 : 34, { fill: i === 3 ? WASH : '#fff', stroke: i === 3 ? ORANGE : LINE }),
    code(x + 12, y + (i > 3 ? 17 : 22), label),
  ]),
]);

{
  const track = [
    [60, 200],
    [110, 170],
    [150, 178],
    [200, 140],
    [255, 150],
    [300, 110],
    [350, 118],
    [400, 90],
  ];
  draw('format-gpx', 'GPX has three things: waypoints, routes and tracks', 260, [
    text(30, 30, 'wpt: a place on its own', { weight: 700, color: GREEN }),
    dot(500, 60, 9, GREEN),
    text(500, 90, 'summit', { anchor: 'middle' }),
    text(30, 52, 'rte: places to pass through, as planned', { weight: 700, color: ORANGE }),
    path(
      points([
        [60, 215],
        [200, 90],
        [330, 190],
        [470, 150],
      ]),
      { stroke: ORANGE, dash: '8 6', width: 2.5 },
    ),
    [
      [60, 215],
      [200, 90],
      [330, 190],
      [470, 150],
    ].map((at) => dot(...at, 6, ORANGE)),
    text(30, 74, 'trk: where someone actually went, point after point', { weight: 700 }),
    path(points(track), { stroke: INK, width: 3 }),
    track.map((at) => dot(...at, 3.5)),
    code(30, 245, 'each point: lat, lon, and often <ele> height and <time>', MUTED, 13),
  ]);
}

draw('format-wkt', 'In WKT a polygon is a list of rings, each in its own parentheses', 260, [
  path('M70 60L300 40L330 200L90 210Z', { stroke: GREEN, width: 3, fill: '#d8e6de' }),
  path('M150 100L230 95L240 160L160 165Z', { stroke: ORANGE, width: 3, fill: '#eef2f0' }),
  code(360, 80, 'POLYGON (', INK, 16),
  code(380, 110, '(0 0, 10 0, 10 8, 0 8, 0 0),', GREEN, 14),
  code(380, 140, '(3 3, 6 3, 6 6, 3 6, 3 3)', ORANGE, 14),
  code(360, 170, ')', INK, 16),
  text(360, 210, 'first ring: the outline', { color: GREEN, weight: 700 }),
  text(360, 232, 'later rings: holes', { color: ORANGE, weight: 700 }),
]);

draw('format-csv', 'Each row of a CSV with latitude and longitude columns becomes a point', 240, [
  rect(20, 30, 360, 150),
  code(36, 58, 'name,lat,lon,visitors', INK, 15),
  path('M28 70H372', { stroke: LINE }),
  ['Market,47.6097,-122.3422,900', 'Needle,47.6205,-122.3493,700', 'Museum,47.6073,-122.3381,400'].map((row, i) =>
    code(36, 100 + i * 30, row, INK, 14),
  ),
  rect(440, 30, 180, 150, { fill: '#d8e6de' }),
  [
    [500, 120],
    [480, 70],
    [540, 145],
  ].map((at, i) => [
    path(`M382 ${95 + i * 30}C420 ${95 + i * 30} 440 ${at[1]} ${at[0] - 8} ${at[1]}`, { stroke: ORANGE, width: 1.5 }),
    dot(...at, 7, ORANGE),
  ]),
  text(20, 212, 'Other columns become properties of the point', { color: MUTED }),
]);

// Encoding one number of a polyline, in four steps: 38.5 degrees of latitude.
{
  const frame = (n, title, parts) =>
    draw(`polyline-steps-${n}`, title, 230, [text(320, 30, title, { anchor: 'middle', weight: 700 }), parts]);
  frame(1, '1. Multiply by 100,000 and round', [
    code(200, 120, '38.5  →  3850000', ORANGE, 26),
    text(320, 170, 'A whole number keeps five decimal places, about 1 metre', { anchor: 'middle', color: MUTED }),
  ]);
  frame(2, '2. Shift left one bit (and flip the bits if negative)', [
    code(160, 120, '3850000 × 2  =  7700000', ORANGE, 24),
    text(320, 170, 'The lowest bit now says whether the number was negative', { anchor: 'middle', color: MUTED }),
  ]);
  const chunks = [0, 17, 31, 10, 7];
  frame(3, '3. Cut into pieces of 5 bits, lowest first', [
    chunks.map((value, i) => [
      rect(60 + i * 108, 80, 96, 60, { fill: WASH, stroke: ORANGE }),
      code(60 + i * 108 + 22, 117, value.toString(2).padStart(5, '0'), INK, 20),
    ]),
    text(320, 180, 'values 0, 17, 31, 10, 7: they rebuild 7,700,000', { anchor: 'middle', color: MUTED }),
  ]);
  frame(4, '4. Mark all but the last, add 63, write the character', [
    ['_', 'p', '~', 'i', 'F'].map((char, i) => [
      rect(60 + i * 108, 70, 96, 80),
      code(60 + i * 108 + 38, 108, char, ORANGE, 30),
      text(60 + i * 108 + 48, 136, i < 4 ? `${[0, 17, 31, 10][i]} + 32 + 63` : '7 + 63', {
        anchor: 'middle',
        size: 12,
        color: MUTED,
      }),
    ]),
    code(260, 190, '38.5  =  _p~iF', INK, 20),
  ]);
}

// From OpenStreetMap to one file, in four steps.
{
  const boxes = ['OpenStreetMap', 'Graph', 'Tiles', 'One PMTiles file'];
  const notes = [
    'Roads and paths as lines of points, with tags such as one way and speed limit',
    'Junctions become nodes; each direction of road between them becomes an edge',
    'The graph is cut into zoom 12 squares, each packed into binary arrays',
    '147,897 compressed tiles and an index, read by byte range',
  ];
  const road = [
    [250, 180],
    [300, 150],
    [360, 165],
    [420, 125],
  ];
  const pictures = [
    [path(points(road), { stroke: MUTED, width: 8 }), road.map((at) => dot(...at, 3))],
    [path(points(road), { stroke: GREEN, width: 3 }), road.map((at) => dot(...at, 8, ORANGE))],
    [0, 1, 2, 3, 4, 5].map((i) =>
      rect(240 + (i % 3) * 60, 115 + Math.floor(i / 3) * 45, 56, 41, { fill: i === 1 ? WASH : '#fff' }),
    ),
    [
      ['index', 200, 50],
      ['tile', 252, 56],
      ['tile', 310, 56],
      ['tile', 368, 56],
      ['…', 426, 30],
    ].map(([label, x, w]) => [rect(x, 140, w, 40), text(x + w / 2, 165, label, { anchor: 'middle', size: 12 })]),
  ];
  boxes.forEach((_, step) => {
    draw(`routing-store-${step + 1}`, notes[step], 240, [
      boxes.map((label, i) => [
        rect(20 + i * 155, 24, 135, 40, { fill: i === step ? WASH : '#fff', stroke: i === step ? ORANGE : LINE }),
        text(87 + i * 155, 49, label, { anchor: 'middle', weight: i === step ? 700 : 400, size: 13 }),
        i < 3 && path(`M${156 + i * 155} 44h18`, { stroke: MUTED }),
      ]),
      pictures[step],
      text(320, 218, notes[step], { anchor: 'middle', color: MUTED, size: 13 }),
    ]);
  });
}

{
  const first = [0, 2, 3, 5, 6];
  const targets = ['B', 'C', 'C', 'A', 'D', 'B'];
  draw('routing-csr', 'Each node says where its edges start; its edges are the entries up to the next start', 260, [
    text(20, 30, 'first[ ]: one entry per node, plus one', { weight: 700 }),
    first.map((value, i) => [
      rect(20 + i * 90, 44, 84, 44, { fill: i === 2 ? WASH : '#fff', stroke: i === 2 ? ORANGE : LINE }),
      code(55 + i * 90, 72, String(value), INK, 18),
      text(62 + i * 90, 106, ['A', 'B', 'C', 'D', 'end'][i], { anchor: 'middle', color: MUTED }),
    ]),
    text(20, 150, 'to[ ]: one entry per edge, all of a node’s edges together', { weight: 700 }),
    targets.map((value, i) => [
      rect(20 + i * 90, 164, 84, 44, {
        fill: i >= 3 && i < 5 ? WASH : '#fff',
        stroke: i >= 3 && i < 5 ? ORANGE : LINE,
      }),
      code(55 + i * 90, 192, value, INK, 18),
      text(62 + i * 90, 226, String(i), { anchor: 'middle', color: MUTED, size: 12 }),
    ]),
    text(20, 250, 'C’s edges are numbers 3 and 4: from first[C] = 3 up to first[D] = 5', {
      color: ORANGE,
      weight: 700,
    }),
  ]);
}

{
  // Bytes of the downtown Seattle tile, measured: 52,104 nodes and 147,427 edges.
  const parts = [
    ['Edges: 14 bytes each', 2064, GREEN],
    ['Nodes: 13 bytes each', 677, ORANGE],
    ['Places and the rest', 397, MUTED],
  ];
  let x = 20;
  draw('routing-bytes', 'Where the 3.1 MB of one dense tile go', 170, [
    text(20, 30, 'One downtown Seattle tile, 3.1 MB before compression', { weight: 700 }),
    parts.map(([label, kb, color], i) => {
      const width = (kb / 3138) * 600;
      const bar = [
        rect(x, 48, width - 3, 44, { fill: color, stroke: color, rx: 4 }),
        rect(20, 108 + i * 20, 12, 12, { fill: color, stroke: color, rx: 2 }),
        text(40, 119 + i * 20, `${label}: ${(kb / 1000).toFixed(1)} MB`, { size: 13 }),
      ];
      x += width;
      return bar;
    }),
  ]);
}

// The antipode: through the Earth, in two steps, and all the land flipped.
draw('antipode-through', 'A line through the centre joins a point and its antipode', 300, [
  `<circle cx="320" cy="150" r="120" fill="#d8e6de" stroke="${GREEN}" stroke-width="2"/>`,
  path('M200 150H440', { stroke: MUTED, dash: '4 6' }),
  path('M236 65L404 235', { stroke: ORANGE, width: 3 }),
  dot(236, 65, 9, ORANGE),
  dot(404, 235, 9, ORANGE),
  dot(320, 150, 5),
  text(222, 55, 'you', { anchor: 'end', weight: 700 }),
  text(418, 252, 'your antipode', { weight: 700 }),
  text(332, 146, 'centre'),
  text(446, 154, 'equator', { color: MUTED }),
]);

{
  const x = (lon) => 40 + ((lon + 180) / 360) * 560;
  const y = (lat) => 40 + ((90 - lat) / 180) * 200;
  const [here, mirrored, there] = [
    [-3.7, 40.4],
    [-3.7, -40.4],
    [176.3, -40.4],
  ].map(([lon, lat]) => [x(lon), y(lat)]);
  const base = [
    rect(40, 40, 560, 200, { fill: '#fff' }),
    path('M40 140H600M320 40V240', { stroke: LINE, width: 1 }),
    dot(...here, 8, GREEN),
    text(here[0] + 12, here[1] - 8, 'Madrid', { weight: 700, color: GREEN }),
  ];
  const frame = (n, title, parts) =>
    draw(`antipode-steps-${n}`, title, 275, [base, parts, text(320, 262, title, { anchor: 'middle', weight: 700 })]);
  frame(1, 'Latitude 40.4, longitude −3.7', []);
  frame(2, 'Change the sign of the latitude: −40.4', [
    path(points([here, mirrored]), { stroke: ORANGE, width: 2.5, dash: '6 6' }),
    dot(...mirrored, 8, ORANGE),
  ]);
  frame(3, 'Add 180 to the longitude: 176.3, in New Zealand', [
    dot(...mirrored, 5, MUTED),
    path(points([mirrored, there]), { stroke: ORANGE, width: 2.5, dash: '6 6' }),
    dot(...there, 8, ORANGE),
    text(there[0] - 12, there[1] + 22, 'antipode', { anchor: 'end', weight: 700, color: ORANGE }),
  ]);
}

{
  // Node reads the TypeScript data file directly, dropping its types.
  const { WORLD_COUNTRIES } = await import('../src/shared/world/worldCountries110m.ts');
  const { geoEquirectangular, geoPath } = await import('d3-geo');
  const projection = geoEquirectangular()
    .scale(620 / (2 * Math.PI))
    .translate([320, 165]);
  const toPath = geoPath(projection).digits(1);
  const land = (flip) => ({
    type: 'MultiPolygon',
    coordinates: WORLD_COUNTRIES.flatMap(({ polygons }) =>
      polygons.map((polygon) =>
        polygon.map((ring) => {
          const pairs = [];
          for (let i = 0; i < ring.length; i += 2) {
            const [lon, lat] = [ring[i], ring[i + 1]];
            pairs.push(flip ? [lon > 0 ? lon - 180 : lon + 180, -lat] : [lon, lat]);
          }
          // Reflecting turns a ring inside out, which on a sphere means "everything else": reverse it.
          return flip ? pairs.reverse() : pairs;
        }),
      ),
    ),
  });
  draw('antipode-land', 'Land, in grey, with all land moved to its antipode, in orange', 335, [
    rect(10, 10, 620, 310, { fill: '#fff' }),
    `<path d="${toPath(land(false))}" fill="#c5d2cb"/>`,
    `<path d="${toPath(land(true))}" fill="${ORANGE}" fill-opacity="0.35" stroke="${ORANGE}" stroke-width="0.7"/>`,
  ]);
}

// Twilight depths, then how night is traced.
{
  const bands = [
    ['Day: sun above the horizon', '#fdf0c2', 60],
    ['Civil twilight, 0° to 6° below', '#c9d3ea', 40],
    ['Nautical twilight, 6° to 12°', '#97a6c9', 40],
    ['Astronomical twilight, 12° to 18°', '#66759c', 40],
    ['Night, more than 18° below', '#2c375c', 50],
  ];
  let y = 20;
  draw('sun-twilight', 'The three twilights, by how far the sun is below the horizon', 270, [
    bands.map(([label, color, height], i) => {
      const band = [
        rect(20, y, 600, height, { fill: color, stroke: color, rx: 0 }),
        text(40, y + height / 2 + 5, label, { color: i > 2 ? '#fff' : INK, weight: 700 }),
      ];
      y += height;
      return band;
    }),
    path('M20 80H620', { stroke: ORANGE, width: 3 }),
    text(610, 74, 'horizon', { anchor: 'end', color: ORANGE, weight: 700 }),
    dot(520, 45, 16, '#ffc21a'),
  ]);
}
{
  const cells = [];
  for (let row = 0; row < 7; row++) for (let column = 0; column < 15; column++) cells.push([row, column]);
  const at = (row, column) => [60 + column * 37, 50 + row * 30];
  // A stand-in for the sun's depth: deepest towards the right.
  const depth = (row, column) => Math.round((column - 7) * 3 + (3 - row) * 2);
  const edge = (t) => points([0, 1, 2, 3, 4, 5, 6].map((row) => at(row, 7 + (t - (3 - row) * 2) / 3)));
  const frame = (n, title, parts) =>
    draw(`sun-steps-${n}`, title, 280, [parts, text(320, 262, title, { anchor: 'middle', weight: 700 })]);
  frame(
    1,
    'A grid of sample points covers the world',
    cells.map(([r, c]) => dot(...at(r, c), 3.5)),
  );
  frame(
    2,
    'At each: how far below the horizon is the sun?',
    cells.map(([r, c]) => {
      const [x, y] = at(r, c);
      return text(x, y + 4, depth(r, c), { anchor: 'middle', size: 11, color: depth(r, c) > 0 ? ORANGE : MUTED });
    }),
  );
  frame(3, 'Trace the line where the depth crosses a threshold', [
    cells.map(([r, c]) => dot(...at(r, c), 2.5, depth(r, c) > 0 ? ORANGE : LINE)),
    path(edge(0.8), { stroke: INK, width: 3 }),
  ]);
  frame(4, 'Four translucent areas over each other make the shading', [
    rect(40, 36, 560, 208, { fill: '#fff' }),
    [0.8, 6, 12, 18].map((t) => `<path d="${edge(t)}L600 230L600 50Z" fill="#0a1630" fill-opacity="0.18"/>`),
  ]);
}

// Why eclipses happen, and how the zones are found.
{
  const row = (y, order, label) => {
    const bodies = {
      sun: [26, '#ffc21a'],
      moon: [10, '#9aa4a0'],
      earth: [18, GREEN],
    };
    const xs = [90, 400, 520];
    return [
      text(20, y - 36, label, { weight: 700 }),
      path(`M90 ${y}H600`, { stroke: LINE, dash: '5 6' }),
      order.map((name, i) => [
        `<circle cx="${xs[i]}" cy="${y}" r="${bodies[name][0]}" fill="${bodies[name][1]}"/>`,
        text(xs[i], y + 46, name, { anchor: 'middle', color: MUTED, size: 13 }),
      ]),
    ];
  };
  draw('eclipse-geometry', 'Which body is in the middle decides the kind of eclipse', 300, [
    row(80, ['sun', 'moon', 'earth'], 'Eclipse of the sun'),
    path('M400 70L520 78M400 90L520 82', { stroke: ORANGE, width: 1.5 }),
    row(220, ['sun', 'earth', 'moon'], 'Eclipse of the moon'),
    path('M400 202L560 214M400 238L560 226', { stroke: ORANGE, width: 1.5 }),
  ]);
}
{
  const cells = [];
  for (let row = 0; row < 7; row++) for (let column = 0; column < 15; column++) cells.push([row, column]);
  const at = (row, column) => [60 + column * 37, 40 + row * 28];
  const share = (row, column) => Math.max(0, Math.round(100 - Math.hypot((column - 7) * 14, (row - 3) * 30)));
  const ring = (r) => `<ellipse cx="320" cy="124" rx="${r * 2.6}" ry="${r}" fill="#0a1630" fill-opacity="0.18"/>`;
  const frame = (n, title, parts) =>
    draw(`eclipse-steps-${n}`, title, 270, [parts, text(320, 250, title, { anchor: 'middle', weight: 700 })]);
  frame(
    1,
    'Sample places all over the Earth',
    cells.map(([r, c]) => dot(...at(r, c), 3.5)),
  );
  frame(
    2,
    'At each moment: how much of the sun is covered at each place?',
    cells.map(([r, c]) => {
      const [x, y] = at(r, c);
      const value = Math.round(share(r, c) / 2);
      return text(x, y + 4, value, { anchor: 'middle', size: 11, color: value ? ORANGE : MUTED });
    }),
  );
  frame(
    3,
    'Keep the greatest share each place sees',
    cells.map(([r, c]) => {
      const [x, y] = at(r, c);
      return text(x, y + 4, share(r, c), { anchor: 'middle', size: 11, color: share(r, c) ? ORANGE : MUTED });
    }),
  );
  frame(4, 'Trace the areas above each share', [
    rect(40, 24, 560, 200, { fill: '#fff' }),
    [95, 75, 55, 35, 18].map(ring),
  ]);
}

// Mercator's stretch, and moving a country by rotating the globe.
{
  const squares = [
    ['equator', 1, 90],
    ['60°', 2, 250],
    ['75°', 3.86, 480],
  ];
  draw('size-stretch', 'The same square of ground, as Mercator draws it at three latitudes', 260, [
    squares.map(([label, side, x]) => [
      rect(x - 25 * side, 120 - 25 * side, 50 * side, 50 * side, { fill: WASH, stroke: ORANGE, rx: 2 }),
      text(x, 240, label, { anchor: 'middle', weight: 700 }),
    ]),
  ]);
  const globe = (parts) => [
    `<circle cx="320" cy="135" r="105" fill="#d8e6de" stroke="${GREEN}" stroke-width="2"/>`,
    path('M215 135H425M320 30V240', { stroke: MUTED, width: 1 }),
    parts,
  ];
  const country = (x, y, color = ORANGE) => [
    path(`M${x - 22} ${y - 14}L${x + 8} ${y - 22}L${x + 24} ${y}L${x + 4} ${y + 20}L${x - 18} ${y + 10}Z`, {
      stroke: color,
      fill: color === ORANGE ? WASH : 'none',
      width: 2,
    }),
    dot(x, y, 4, color),
  ];
  const frame = (n, title, parts) =>
    draw(`size-steps-${n}`, title, 280, [parts, text(320, 266, title, { anchor: 'middle', weight: 700 })]);
  frame(1, 'A country on the globe, and its middle', globe(country(270, 80)));
  frame(2, 'Rotate so the middle is where equator and meridian cross', [
    globe([country(320, 135), country(270, 80, MUTED)]),
    path('M270 80Q320 80 320 130', { stroke: INK, dash: '4 5' }),
  ]);
  frame(3, 'Rotate again, to the chosen place', [
    globe([country(375, 180), country(320, 135, MUTED)]),
    path('M320 135Q375 135 375 175', { stroke: INK, dash: '4 5' }),
  ]);
  frame(4, 'The flat map then stretches it for its new latitude', [
    rect(60, 30, 520, 205, { fill: '#fff' }),
    path('M60 175H580', { stroke: MUTED, width: 1 }),
    country(200, 175),
    path('M400 40L460 24L492 68L452 108L408 88Z', { stroke: MUTED, dash: '5 4' }),
    text(200, 220, 'at the equator', { anchor: 'middle' }),
    text(450, 134, 'at home, far north', { anchor: 'middle' }),
  ]);
}

// Making a choropleth, and how the choice of classes changes it.
{
  const shades = ['#edf8e9', '#bae4b3', '#74c476', '#31a354', '#006d2c'];
  const countries = [
    ['France', 68],
    ['Japan', 124],
    ['Brazil', 216],
    ['India', 1429],
  ];
  const table = (highlight) =>
    countries.map(([name, value], i) => [
      rect(30, 50 + i * 40, 190, 34, { fill: highlight === i ? WASH : '#fff' }),
      text(42, 72 + i * 40, name),
      text(208, 72 + i * 40, value, { anchor: 'end' }),
    ]);
  const shapes = (fills) =>
    [
      [360, 60, 90, 70],
      [520, 70, 70, 60],
      [370, 150, 110, 80],
      [500, 145, 90, 85],
    ].map(([x, y, w, h], i) => [
      rect(x, y, w, h, { fill: fills[i], stroke: GREEN, rx: 14 }),
      text(x + w / 2, y + h / 2 + 5, countries[i][0], {
        anchor: 'middle',
        size: 12,
        color: fills[i] === shades[4] ? '#fff' : INK,
      }),
    ]);
  const plain = ['#fff', '#fff', '#fff', '#fff'];
  const frame = (n, title, parts) =>
    draw(`choropleth-steps-${n}`, title, 280, [parts, text(320, 264, title, { anchor: 'middle', weight: 700 })]);
  frame(1, 'A table: one country per row, with its value', [table(-1)]);
  frame(2, 'Each row is matched to a country outline', [
    table(2),
    shapes(plain),
    path('M222 147C290 147 300 190 368 190', { stroke: ORANGE, width: 2.5 }),
  ]);
  frame(3, 'The values are sorted and cut into classes', [
    path('M60 140H580', { stroke: MUTED }),
    [68, 124, 216, 1429].map((v, i) => [
      dot(80 + i * 160, 140, 8, GREEN),
      text(80 + i * 160, 170, v, { anchor: 'middle' }),
    ]),
    [160, 320, 480].map((x) => path(`M${x} 100V180`, { stroke: ORANGE, width: 2.5, dash: '6 5' })),
  ]);
  frame(4, 'Each class gets a shade', [table(-1), shapes([shades[1], shades[2], shades[3], shades[4]])]);

  const values = [2, 3, 3, 4, 5, 5, 6, 7, 8, 9, 11, 13, 16, 22, 60];
  const row = (y, label, classOf) => [
    text(30, y - 16, label, { weight: 700 }),
    values.map((value, i) => [
      rect(30 + i * 39, y, 35, 35, { fill: shades[classOf(value, i)], stroke: LINE, rx: 4 }),
      text(47 + i * 39, y + 22, value, { anchor: 'middle', size: 12, color: classOf(value, i) > 2 ? '#fff' : INK }),
    ]),
  ];
  draw('choropleth-classes', 'The same values cut two ways', 200, [
    row(50, 'Equal intervals: nearly everything lands in the lightest class', (v) =>
      Math.min(4, Math.floor((v - 2) / 11.6)),
    ),
    row(140, 'Quantiles: the same number in each class', (_, i) => Math.floor(i / 3)),
  ]);
}

// One disputed shape between two countries, recoloured by viewpoint.
{
  const left = 'M80 40L300 30L280 110L330 200L90 220Z';
  const right = 'M360 35L560 50L550 215L330 200L380 120Z';
  const area = 'M300 30L360 35L380 120L330 200L280 110Z';
  const [blue, sand] = ['#b9d7ea', '#f2d5a8'];
  const frame = (n, title, fill) =>
    draw(`disputed-steps-${n}`, title, 280, [
      path(left, { fill: blue, stroke: MUTED }),
      path(right, { fill: sand, stroke: MUTED }),
      path(area, { fill, stroke: ORANGE, width: 2.5, dash: '7 5' }),
      text(180, 130, 'Country A', { anchor: 'middle', weight: 700 }),
      text(460, 130, 'Country B', { anchor: 'middle', weight: 700 }),
      text(320, 262, title, { anchor: 'middle', weight: 700 }),
    ]);
  frame(1, 'The disputed area is a shape of its own', '#fff');
  frame(2, 'Control on the ground: A holds it', blue);
  frame(3, 'Another viewpoint: shown as part of B', sand);
  frame(4, 'A view that gives it to nobody leaves it white', '#fff');
}

// Where a camera keeps its notes, and how the position is read.
draw('photo-file', 'The EXIF block sits near the start of a photo, before the picture itself', 190, [
  rect(20, 60, 60, 70),
  text(50, 100, 'start', { anchor: 'middle', size: 12 }),
  rect(86, 60, 240, 70, { fill: WASH, stroke: ORANGE }),
  text(206, 52, 'EXIF block', { anchor: 'middle', weight: 700, color: ORANGE }),
  ['time', 'GPS', 'preview'].map((label, i) => [
    rect(96 + i * 75, 75, 70, 40),
    text(131 + i * 75, 100, label, { anchor: 'middle', size: 13 }),
  ]),
  rect(332, 60, 288, 70, { fill: '#d8e6de' }),
  text(476, 100, 'picture data (not read)', { anchor: 'middle' }),
]);
{
  const frame = (n, title, parts) =>
    draw(`photo-steps-${n}`, title, 220, [parts, text(320, 200, title, { anchor: 'middle', weight: 700 })]);
  frame(1, 'The first bytes say what kind of file it is', [code(180, 100, 'FF D8 FF E1 …  =  a JPEG', ORANGE, 22)]);
  frame(2, 'Walk its parts to the EXIF block', [
    ['header', 'EXIF', 'tables', 'picture'].map((label, i) => [
      rect(60 + i * 135, 70, 125, 50, { fill: i === 1 ? WASH : '#fff', stroke: i === 1 ? ORANGE : LINE }),
      text(122 + i * 135, 100, label, { anchor: 'middle', weight: i === 1 ? 700 : 400 }),
    ]),
  ]);
  frame(3, 'Follow its table to the GPS entries', [
    rect(60, 40, 200, 120),
    code(75, 70, '0x010F  camera maker', INK, 12),
    code(75, 95, '0x8769  EXIF table →', INK, 12),
    code(75, 120, '0x8825  GPS table →', ORANGE, 12),
    path('M262 116H360', { stroke: ORANGE, width: 2.5 }),
    rect(362, 40, 220, 120, { fill: WASH, stroke: ORANGE }),
    code(376, 72, 'latitude ref   N', INK, 13),
    code(376, 97, 'latitude  47 36 35', INK, 13),
    code(376, 122, 'longitude ref  W', INK, 13),
    code(376, 147, 'longitude 122 20 32', INK, 13),
  ]);
  frame(4, 'Degrees, minutes, seconds become decimal degrees', [
    code(130, 90, '47 + 36/60 + 35/3600', INK, 22),
    code(230, 140, '= 47.6097 N', ORANGE, 24),
  ]);
}
