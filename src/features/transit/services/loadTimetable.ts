// Downloads a day's timetable: the region's manifest names its file, and the file of walks along the streets that all
// of the region's days share. Both arrive gzipped and are unzipped here.

import { type DayKind, manifestFile, TRANSIT_PATH, type TransitManifest } from '../domain/transitDay';
import { decodeTransitDay, decodeWalkData } from '../domain/transitFormat';
import type { WalkData } from '../domain/walkData';
import { type Timetable, TransitDataError } from './TransitService';

type Fetch = (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json' | 'body'>>;

const DAY_NAMES: Record<DayKind, string> = { weekday: 'weekday', saturday: 'Saturday', sunday: 'Sunday' };

/** The manifest is fetched again after this long, in case a new timetable has been built. */
const MANIFEST_MS = 10 * 60 * 1000;

export function timetableLoader(origin: string, fetcher: Fetch = (url) => fetch(url)) {
  const manifests = new Map<string, { at: number; manifest: Promise<TransitManifest> }>();
  const walks = new Map<string, Promise<WalkData | null>>();

  const unzipped = async (file: string): Promise<ArrayBuffer> => {
    const response = await fetcher(new URL(`${TRANSIT_PATH}${file}`, origin).href);
    if (!response.ok || !response.body) throw new Error(`${file} answered ${response.status}.`);
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  };

  const manifestOf = (region: string) => {
    const known = manifests.get(region);
    if (known && Date.now() - known.at < MANIFEST_MS) return known.manifest;
    const manifest = (async () => {
      const response = await fetcher(new URL(`${TRANSIT_PATH}${manifestFile(region)}`, origin).href);
      if (response.status === 404) throw new TransitDataError('There is no timetable for this area yet.');
      if (!response.ok) throw new Error(`The manifest answered ${response.status}.`);
      return (await response.json()) as TransitManifest;
    })();
    manifests.set(region, { at: Date.now(), manifest });
    manifest.catch(() => manifests.delete(region));
    return manifest;
  };

  // The walks are kept for every day of the region; without them, walks are drawn in straight lines.
  const walkOf = (file: string) => {
    let walk = walks.get(file);
    if (!walk) {
      walk = unzipped(file)
        .then(decodeWalkData)
        .catch(() => null);
      walks.set(file, walk);
    }
    return walk;
  };

  return async (region: string, kind: DayKind): Promise<Timetable> => {
    const manifest = await manifestOf(region);
    const entry = manifest.days.find((candidate) => candidate.kind === kind);
    if (!entry) throw new TransitDataError(`There is no ${DAY_NAMES[kind]} service in this area.`);
    const [day, walk] = await Promise.all([
      unzipped(entry.file).then(decodeTransitDay),
      manifest.walk ? walkOf(manifest.walk.file) : null,
    ]);
    // Walks made for other stops would send people to the wrong places.
    return { day, walk: walk && walk.stops === day.stopNames.length ? walk : null };
  };
}
