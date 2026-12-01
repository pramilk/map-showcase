// The Web Worker that traces an eclipse on the map.
import { lunarShapes, shadowShapes, solarShapes } from '../domain/eclipseShapes';
import type { ShapeMessage, ShapeReply } from '../services/eclipseMessages';

const scope = self as unknown as {
  postMessage(message: ShapeReply): void;
  onmessage: ((event: MessageEvent<ShapeMessage>) => void) | null;
};

scope.onmessage = ({ data }) => {
  // The work cannot be interrupted, so there is nothing to do for a cancel.
  if (!('job' in data)) return;
  try {
    const { job } = data;
    const result =
      job.type === 'shadow'
        ? shadowShapes(job.of, job.ms)
        : job.type === 'solar'
          ? solarShapes(job.eclipse)
          : lunarShapes(job.eclipse);
    scope.postMessage({ id: data.id, type: 'done', result });
  } catch (error) {
    scope.postMessage({ id: data.id, type: 'failed', message: error instanceof Error ? error.message : String(error) });
  }
};
