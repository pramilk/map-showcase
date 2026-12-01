import { ACCESS_CAR, ROUTING_GRAPH_ZOOM, tileOf } from '../graphFormat';
import type { FixtureTile } from './encodeGraphTile';

/** Three points along one street, and its tile: node 0 <-> 1 <-> 2, 100 m apart in graph terms at 36 km/h. */
export const ROAD_POINTS = [
  { lat: 47.6, lon: -122.33 },
  { lat: 47.6, lon: -122.329 },
  { lat: 47.6, lon: -122.328 },
] as const;

export const [ROAD_X, ROAD_Y] = tileOf(ROAD_POINTS[0].lon, ROAD_POINTS[0].lat, ROUTING_GRAPH_ZOOM);

const edge = (from: number, to: number) => ({ from, to, len: 100, access: ACCESS_CAR });

export const STRAIGHT_ROAD: FixtureTile = {
  x: ROAD_X,
  y: ROAD_Y,
  nodes: ROAD_POINTS,
  edges: [edge(0, 1), edge(1, 0), edge(1, 2), edge(2, 1)],
};
