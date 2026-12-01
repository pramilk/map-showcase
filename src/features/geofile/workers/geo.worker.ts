// The Web Worker that reads and converts geo data.
import { analyzeGeo } from '../domain/analyzeGeo';
import type { GeoMessage, GeoReply } from '../services/geoMessages';

const scope = self as unknown as {
  postMessage(message: GeoReply): void;
  onmessage: ((event: MessageEvent<GeoMessage>) => void) | null;
};

scope.onmessage = ({ data }) => {
  // Reading cannot be interrupted, so there is nothing to do for a cancel.
  if (!('request' in data)) return;
  try {
    scope.postMessage({ id: data.id, type: 'done', result: analyzeGeo(data.request) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    scope.postMessage({ id: data.id, type: 'failed', message });
  }
};
