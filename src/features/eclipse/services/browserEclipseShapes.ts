// Map shapes made in a worker, which loads only when first needed: they take a good part of a second to work out.
import type { Feature } from 'geojson';
import { type ClientWorker, WorkerClient } from '../../../shared/workers/WorkerClient';
import type { ShapeJob, ShapeRequest } from './eclipseMessages';

type Message = Omit<ShapeRequest, 'id'>;

export type ShapeMaker = (job: ShapeJob, signal: AbortSignal) => Promise<Feature[]>;

const client = new WorkerClient<Message, never, Feature[]>(
  () =>
    new Worker(new URL('../workers/eclipse.worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as ClientWorker<Message, never, Feature[]>,
  { crashed: 'The map of this eclipse could not be drawn.' },
);

export const browserEclipseShapes: ShapeMaker = (job, signal) =>
  client.request(
    () => ({ job }),
    signal,
    () => {},
  );
