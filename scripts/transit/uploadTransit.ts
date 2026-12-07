// Uploads a region's built timetables (.transit/out/<region>/) to the R2 bucket the site serves them from:
//   npm run upload:transit -- seattle
// The timetables go first and the manifest that names them last, so visitors never get a manifest naming a missing
// file. Then the files of older builds are cleaned up: the build live before this one is kept, for pages still open,
// and what the build before that named is deleted. Nothing is deleted unless this upload went through, and nothing
// that either of the two names.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { manifestFiles, sameFiles, staleFiles } from '../../src/features/transit/build/retention';
import { MANIFEST_NAME } from '../../src/features/transit/domain/transitDay';

const BUCKET = 'map-showcase-transit';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const MANIFEST_CACHE = 'public, max-age=300';

const region = process.argv[2] ?? '';
if (!/^[a-z0-9-]+$/.test(region)) {
  console.error('Usage: npm run upload:transit -- <region>');
  process.exit(1);
}
const folder = join(process.cwd(), '.transit', 'out', region);
const files = readdirSync(folder);
const timetables = files.filter((file) => file.endsWith('.bin.gz'));
const manifest = MANIFEST_NAME;
// A region's files are kept together in a folder of its name in the bucket.
const keyOf = (file: string) => `${region}/${file}`;
const previousManifest = 'previous.json';
const fares = files.filter((file) => file.startsWith('fares-') && file.endsWith('.json'));
if (timetables.length === 0 || !files.includes(manifest)) {
  console.error(`Nothing built in ${folder}. Run npm run build:transit -- ${region} first.`);
  process.exit(1);
}

const wrangler = (args: string[], stdio: 'inherit' | 'pipe' = 'inherit') =>
  execFileSync(process.execPath, [join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js'), ...args], {
    stdio,
  });

/** Puts a file in the region's folder in the bucket. */
const put = (file: string, path: string, type: string, cache: string) => {
  const key = keyOf(file);
  console.log(`Uploading ${key}`);
  wrangler([
    'r2',
    'object',
    'put',
    `${BUCKET}/${key}`,
    '--file',
    path,
    '--content-type',
    type,
    '--cache-control',
    cache,
    '--remote',
  ]);
};

const scratch = mkdtempSync(join(tmpdir(), 'transit-upload-'));
/** The text of a file in the region's folder in the bucket, or null where there is none (or it could not be read). */
const read = (file: string): string | null => {
  const path = join(scratch, file);
  const key = keyOf(file);
  try {
    wrangler(['r2', 'object', 'get', `${BUCKET}/${key}`, '--file', path, '--remote'], 'pipe');
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
};
const filesOf = (text: string | null): Set<string> | null => {
  if (text === null) return null;
  try {
    return manifestFiles(JSON.parse(text));
  } catch {
    return null;
  }
};

try {
  // What is live now and what was live before it, read before anything is replaced.
  const liveText = read(manifest);
  const live = filesOf(liveText);
  const older = filesOf(read(previousManifest));

  for (const file of timetables) put(file, join(folder, file), 'application/octet-stream', IMMUTABLE);
  for (const file of fares) put(file, join(folder, file), 'application/json', IMMUTABLE);
  put(manifest, join(folder, manifest), 'application/json', MANIFEST_CACHE);

  const next = filesOf(readFileSync(join(folder, manifest), 'utf8'));
  if (!next) throw new Error(`${manifest} names no files.`);
  if (live && liveText !== null && !sameFiles(live, next)) {
    // This build replaces another: that one becomes the previous, and the one before it can go.
    const path = join(scratch, previousManifest);
    writeFileSync(path, liveText);
    put(previousManifest, path, 'application/json', MANIFEST_CACHE);
    for (const file of older ? staleFiles(older, next, live) : []) {
      console.log(`Deleting ${keyOf(file)}`);
      wrangler(['r2', 'object', 'delete', `${BUCKET}/${keyOf(file)}`, '--remote']);
    }
  } else {
    console.log('No earlier build in this folder, or the same files as before: nothing to clean up.');
  }
  console.log('Done.');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
