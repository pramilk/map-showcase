import { detectGeoFormat } from '../../../shared/geodata/geoReaders';
import type { ToolResult } from '../../../shared/geodata/toolResult';
import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import { analyzeGeo, type GeoAnalysis, type GeoRequest } from '../domain/analyzeGeo';
import type { GeoMessageRequest } from './geoMessages';

type Message = Omit<GeoMessageRequest, 'id'>;

export type GeoWorker = ClientWorker<Message, never, ToolResult<GeoAnalysis>>;

export interface GeoReading {
  analyze(request: GeoRequest, signal: AbortSignal): Promise<ToolResult<GeoAnalysis>>;
}

/**
 * Reads geo data in a worker, so that a large file does not freeze the page. KML and GPX are XML, which only the page
 * itself can parse, so they are read there.
 */
export class GeoAnalyzer implements GeoReading {
  readonly #client: WorkerClient<Message, never, ToolResult<GeoAnalysis>>;

  constructor(create: () => GeoWorker) {
    this.#client = new WorkerClient(create, { crashed: 'The file could not be read. It may be too large.' });
  }

  analyze(request: GeoRequest, signal: AbortSignal): Promise<ToolResult<GeoAnalysis>> {
    const format = request.format === 'auto' ? detectGeoFormat(request.text) : request.format;
    if (format === 'kml' || format === 'gpx') return Promise.resolve(analyzeGeo(request));
    return this.#client.request(
      () => ({ request }),
      signal,
      () => {},
    );
  }
}
