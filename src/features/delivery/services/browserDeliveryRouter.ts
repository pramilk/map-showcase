// The delivery router used by the page. The worker loads only when a plan is first asked for.
import { routingArchiveUrl } from '../../../shared/routing/routingData';
import { DeliveryClient, type DeliveryWorker } from './DeliveryClient';

export const browserDeliveryRouter = new DeliveryClient(
  () =>
    new Worker(new URL('../workers/delivery.worker.ts', import.meta.url), {
      type: 'module',
    }) as unknown as DeliveryWorker,
  routingArchiveUrl,
);
