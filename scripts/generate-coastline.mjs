// Builds public/geo/coastline.json (the "None" basemap) from the Natural Earth 1:110m outline in
// dev-microtools (public domain). Run once: node scripts/generate-coastline.mjs <path-to-worldLand110m.ts>
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const source = process.argv[2];
if (!source) throw new Error('Pass the path to worldLand110m.ts');
const { WORLD_LAND } = await import(pathToFileURL(path.resolve(source)).href);

/** Keeps each step the short way round, so a line crossing the antimeridian does not span the map. */
function unwrap(ring) {
  const out = [];
  for (let i = 0; i < ring.length; i += 2) {
    let lon = ring[i];
    const previous = out.at(-1)?.[0];
    if (previous !== undefined) lon -= Math.round((lon - previous) / 360) * 360;
    out.push([lon, ring[i + 1]]);
  }
  return out;
}

const coordinates = WORLD_LAND.flat().map(unwrap);
writeFileSync(
  new URL('../public/geo/coastline.json', import.meta.url),
  JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates } }),
);
