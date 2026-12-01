import type { LatLon } from '../geo/LatLon';
import type { PlannedLeg } from './RoutePlanner';
import type { TravelMode } from './travelModes';

export interface RouteRequest {
  id: number;
  archiveUrl: string;
  mode: TravelMode;
  points: readonly LatLon[];
}

export type RouteReply =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'done'; legs: PlannedLeg[] }
  | { id: number; type: 'failed'; message: string };
