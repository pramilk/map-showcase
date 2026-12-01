// The Web Worker that plans routes, so that searching never blocks the page.
import { PMTiles } from 'pmtiles';
import { PmtilesTileProvider } from './PmtilesTileProvider';
import { RoutePlanner } from './RoutePlanner';
import { RoutingService } from './RoutingService';
import type { RouteReply, RouteRequest } from './routeMessages';

const scope = self as unknown as {
  postMessage(message: RouteReply): void;
  onmessage: ((event: MessageEvent<RouteRequest>) => void) | null;
};

const service = new RoutingService((url) => new RoutePlanner(new PmtilesTileProvider(new PMTiles(url))));

scope.onmessage = ({ data }) => {
  void service.handle(data, (reply) => scope.postMessage(reply));
};
