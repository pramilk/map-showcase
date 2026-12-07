// Builds a region's transit timetables: downloads its GTFS feeds, picks an ordinary weekday, Saturday and Sunday, and
// writes one gzipped file for each, then walks along the streets from every stop on the site's routing graph for the
// walking file all days share, and a manifest naming them, to .transit/out/<region>/. Upload with upload:transit.
//
//   npm run build:transit -- seattle                 download the feeds again
//   npm run build:transit -- seattle --cached        use the feeds already downloaded
//   --site=https://...                               where to read the routing graph (the live site by default)
//   --no-walks                                       leave out the walking file: walks are then straight lines

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { PMTiles } from 'pmtiles';
import { buildWalks } from '../../src/features/transit/build/buildWalks';
import { buildFares } from '../../src/features/transit/build/gtfsFares';
import { type GtfsFeed, gtfsToDay } from '../../src/features/transit/build/gtfsToDay';
import { typicalDates } from '../../src/features/transit/build/typicalDates';
import type { TransitDay } from '../../src/features/transit/domain/transitDay';
import { manifestFile, type TransitManifest, tripCount } from '../../src/features/transit/domain/transitDay';
import { encodeTransitDay, encodeWalkData } from '../../src/features/transit/domain/transitFormat';
import { transitRegion } from '../../src/features/transit/domain/transitRegions';
import { PmtilesTileProvider } from '../../src/shared/routing/PmtilesTileProvider';
import { ARCHIVE_PATH, ROUTING_ARCHIVE } from '../../src/shared/routing/routingData';
import { unzipText } from './unzip';

const [regionId = '', ...flags] = process.argv.slice(2);
const region = transitRegion(regionId);
if (!region) {
  console.error(`Usage: npm run build:transit -- <region> [--cached]. Unknown region "${regionId}".`);
  process.exit(1);
}

const root = join(process.cwd(), '.transit');
const feedFolder = join(root, 'feeds', region.id);
const outFolder = join(root, 'out', region.id);
await mkdir(feedFolder, { recursive: true });

const feeds: GtfsFeed[] = [];
for (const source of region.feeds) {
  const file = join(feedFolder, `${source.id}.zip`);
  if (!flags.includes('--cached') || !existsSync(file)) {
    console.log(`Downloading ${source.id} from ${source.url}`);
    const response = await fetch(source.url, { headers: { 'user-agent': 'gtfs-build' } });
    if (!response.ok) throw new Error(`${source.url} answered ${response.status}.`);
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  const files = unzipText(await readFile(file));
  feeds.push({ id: source.id, read: (name) => files.get(name) ?? null });
  console.log(`${source.id}: ${files.size} files. Terms: ${source.terms}`);
}

const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
const dates = typicalDates(feeds, today);
await rm(outFolder, { recursive: true, force: true });
await mkdir(outFolder, { recursive: true });

const manifest: TransitManifest = {
  region: region.id,
  builtOn: new Date().toISOString().slice(0, 10),
  validFrom: '',
  validUntil: '',
  days: [],
};
let firstDay: TransitDay | null = null;
for (const [kind, date] of Object.entries(dates)) {
  const skipped: string[] = [];
  const day = gtfsToDay(feeds, { region: region.id, date, onSkip: (why) => skipped.push(why) });
  manifest.validFrom = day.validFrom;
  manifest.validUntil = day.validUntil;
  firstDay ??= day;
  const encoded = encodeTransitDay(day);
  const zipped = gzipSync(encoded, { level: 9 });
  // Named by its contents, so a file once served never changes and can be cached for good. The name comes from the data,
  // not from the gzip bytes, whose header differs between Windows and Linux: the same data then has the same name wherever
  // it is built, and a weekly rebuild with nothing new changes no name.
  const hash = createHash('sha256').update(encoded).digest('hex').slice(0, 10);
  const file = `${region.id}-${kind}-${date}-${hash}.bin.gz`;
  await writeFile(join(outFolder, file), zipped);
  manifest.days.push({ kind: day.kind, date: day.date, file, bytes: zipped.length });
  const stops = day.patternStops.length;
  console.log(
    `${kind} ${day.date}: ${tripCount(day)} trips, ${day.patternStart.length - 1} patterns (${stops} pattern stops), ` +
      `${day.times.length / 2} stop times, ${(zipped.length / 1e6).toFixed(2)} MB gzipped` +
      (skipped.length ? `; ${skipped.length} trips skipped, e.g. ${skipped[0]}` : ''),
  );
}
// What rides cost, from the feeds' own fare files: small, so plain JSON.
const fares = buildFares(feeds);
if (fares) {
  const text = JSON.stringify(fares);
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 10);
  const file = `${region.id}-fares-${hash}.json`;
  await writeFile(join(outFolder, file), text);
  manifest.fares = { file, bytes: text.length };
  console.log(
    `Fares: ${Object.keys(fares.routes).length} routes, ${fares.services.length} services, ${text.length} bytes`,
  );
} else console.log('Fares: the feeds do not say what rides cost.');
const SITE = flags.find((flag) => flag.startsWith('--site='))?.slice(7) ?? 'https://map-showcase.pramilk.workers.dev';
if (firstDay && !flags.includes('--no-walks')) {
  // Every day lists the same stops, so the walks from the first serve them all.
  const archive = new URL(`${ARCHIVE_PATH}${ROUTING_ARCHIVE}`, SITE).href;
  console.log(`Walking from ${firstDay.stopNames.length} stops on ${archive}`);
  const started = Date.now();
  const { walk, stranded } = await buildWalks(firstDay, new PmtilesTileProvider(new PMTiles(archive)), (done, total) =>
    process.stdout.write(`\r  ${done} of ${total} stops, ${Math.round((Date.now() - started) / 1000)} s`),
  );
  const encoded = encodeWalkData(walk);
  const zipped = gzipSync(encoded, { level: 9 });
  const hash = createHash('sha256').update(encoded).digest('hex').slice(0, 10);
  const file = `${region.id}-walk-${hash}.bin.gz`;
  await writeFile(join(outFolder, file), zipped);
  manifest.walk = { file, bytes: zipped.length };
  console.log(
    `\n  ${walk.hexQ.length} hexagons, ${walk.hexOf.length} stop-to-hexagon walks, ${walk.changeTo.length} changes, ` +
      `${(zipped.length / 1e6).toFixed(2)} MB gzipped${stranded.length ? `; ${stranded.length} stops with no street near, e.g. ${stranded[0]}` : ''}`,
  );
}
await writeFile(join(outFolder, manifestFile(region.id)), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Written to ${outFolder}`);
