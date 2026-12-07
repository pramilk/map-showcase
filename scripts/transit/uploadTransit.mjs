// Uploads a region's built timetables (.transit/out/<region>/) to the R2 bucket the site serves them from:
//   npm run upload:transit -- seattle
// The timetables go first and the manifest that names them last, so visitors never get a manifest naming a missing
// file. Old timetables are left in place for pages still open; they are small.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const BUCKET = 'map-showcase-transit';
const region = process.argv[2] ?? '';
if (!/^[a-z0-9-]+$/.test(region)) {
  console.error('Usage: npm run upload:transit -- <region>');
  process.exit(1);
}
const folder = join(process.cwd(), '.transit', 'out', region);
const files = readdirSync(folder);
const timetables = files.filter((file) => file.endsWith('.bin.gz'));
const manifest = `${region}.json`;
const fares = files.filter((file) => file.includes('-fares-') && file.endsWith('.json'));
if (timetables.length === 0 || !files.includes(manifest)) {
  console.error(`Nothing built in ${folder}. Run npm run build:transit -- ${region} first.`);
  process.exit(1);
}

const put = (file, type, cache) => {
  console.log(`Uploading ${file}`);
  execFileSync(
    process.execPath,
    [
      join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js'),
      'r2',
      'object',
      'put',
      `${BUCKET}/${file}`,
      '--file',
      join(folder, file),
      '--content-type',
      type,
      '--cache-control',
      cache,
      '--remote',
    ],
    { stdio: 'inherit' },
  );
};
for (const file of timetables) put(file, 'application/octet-stream', 'public, max-age=31536000, immutable');
for (const file of fares) put(file, 'application/json', 'public, max-age=31536000, immutable');
put(manifest, 'application/json', 'public, max-age=300');
console.log('Done.');
