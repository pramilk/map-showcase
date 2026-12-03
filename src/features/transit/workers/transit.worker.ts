// The Web Worker that loads transit timetables and searches them, so the page never waits on it. Walks at either end
// follow the streets of the site's routing graph, read a tile at a time as for the other routing tools.
import { PMTiles } from 'pmtiles';
import { PmtilesTileProvider } from '../../../shared/routing/PmtilesTileProvider';
import { RoutePlanner } from '../../../shared/routing/RoutePlanner';
import { ARCHIVE_PATH, ROUTING_ARCHIVE } from '../../../shared/routing/routingData';
import { LiveFeeds } from '../services/liveFeeds';
import { timetableLoader } from '../services/loadTimetable';
import { streetWalk } from '../services/streetWalk';
import { TransitService } from '../services/TransitService';
import type { TransitMessage, TransitReply } from '../services/transitMessages';

const scope = self as unknown as {
  postMessage(message: TransitReply): void;
  onmessage: ((event: MessageEvent<TransitMessage>) => void) | null;
};

const { origin } = self.location;
const tiles = new PmtilesTileProvider(new PMTiles(new URL(`${ARCHIVE_PATH}${ROUTING_ARCHIVE}`, origin).href));
const planner = new RoutePlanner(tiles);
const service = new TransitService(
  timetableLoader(origin),
  (place, reach, maxSeconds) => streetWalk(place, tiles, reach.grid, reach.network.stops, maxSeconds),
  async (from, to) => (await planner.leg(from, to, 'walk')).line.map(({ lat, lon }): [number, number] => [lon, lat]),
  new LiveFeeds(async (path) => {
    const response = await fetch(new URL(path, origin));
    if (!response.ok) throw new Error(`Live feed: ${response.status}`);
    return response.arrayBuffer();
  }),
);

scope.onmessage = ({ data }) => {
  void service.handle(data, (reply) => scope.postMessage(reply));
};
