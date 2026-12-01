// The Web Worker that plans delivery runs, so that searching and ordering never block the page.
import { PMTiles } from 'pmtiles';
import { PmtilesTileProvider } from '../../../shared/routing/PmtilesTileProvider';
import { RoutePlanner } from '../../../shared/routing/RoutePlanner';
import { TravelMatrixBuilder } from '../../../shared/routing/TravelMatrixBuilder';
import { DeliveryPlanner } from '../services/DeliveryPlanner';
import { DeliveryService } from '../services/DeliveryService';
import type { DeliveryMessage, DeliveryReply } from '../services/deliveryMessages';

const scope = self as unknown as {
  postMessage(message: DeliveryReply): void;
  onmessage: ((event: MessageEvent<DeliveryMessage>) => void) | null;
};

const service = new DeliveryService((url) => {
  // One set of downloaded road tiles serves both the travel times and the drawn routes.
  const tiles = new PmtilesTileProvider(new PMTiles(url));
  return new DeliveryPlanner({ matrix: new TravelMatrixBuilder(tiles), routes: new RoutePlanner(tiles) });
});

scope.onmessage = ({ data }) => {
  void service.handle(data, (reply) => scope.postMessage(reply));
};
