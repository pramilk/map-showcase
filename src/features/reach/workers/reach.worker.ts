// The Web Worker that calculates travel time areas, so that searching never blocks the page.
import { PMTiles } from 'pmtiles';
import { PmtilesTileProvider } from '../../../shared/routing/PmtilesTileProvider';
import { ReachCalculator } from '../services/ReachCalculator';
import { ReachService } from '../services/ReachService';
import type { ReachMessage, ReachReply } from '../services/reachMessages';

const scope = self as unknown as {
  postMessage(message: ReachReply): void;
  onmessage: ((event: MessageEvent<ReachMessage>) => void) | null;
};

const service = new ReachService((url) => new ReachCalculator(new PmtilesTileProvider(new PMTiles(url))));

scope.onmessage = ({ data }) => {
  void service.handle(data, (reply) => scope.postMessage(reply));
};
