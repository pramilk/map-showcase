// The router used by the pages. The worker, and the routing code in it, load only when a route is first asked for.
import { RouteClient, type RoutingWorker } from './RouteClient';
import { ARCHIVE_PATH, ROUTING_ARCHIVE } from './routingData';

export const browserRouter = new RouteClient(
  () => new Worker(new URL('./routing.worker.ts', import.meta.url), { type: 'module' }) as unknown as RoutingWorker,
  () => new URL(`${ARCHIVE_PATH}${ROUTING_ARCHIVE}`, window.location.origin).href,
);
