// The reader used by the page. The worker loads only when there is something to read.
import { GeoAnalyzer, type GeoWorker } from './GeoAnalyzer';

export const browserGeoAnalyzer = new GeoAnalyzer(
  () => new Worker(new URL('../workers/geo.worker.ts', import.meta.url), { type: 'module' }) as unknown as GeoWorker,
);
