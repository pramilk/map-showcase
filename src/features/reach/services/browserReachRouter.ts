// The router used by the page. The worker loads only when an area is first asked for.
import { routingArchiveUrl } from '../../../shared/routing/routingData';
import { ReachClient, type ReachWorker } from './ReachClient';

export const browserReachRouter = new ReachClient(
  () =>
    new Worker(new URL('../workers/reach.worker.ts', import.meta.url), { type: 'module' }) as unknown as ReachWorker,
  routingArchiveUrl,
);
