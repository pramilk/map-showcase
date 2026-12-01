import type { LatLon } from '../geo/LatLon';
import type { WorkerReply } from '../workers/workerMessages';
import type { PlannedLeg } from './RoutePlanner';
import type { TravelMode } from './travelModes';

export interface RouteRequest {
  id: number;
  archiveUrl: string;
  mode: TravelMode;
  points: readonly LatLon[];
}

export interface RouteProgress {
  done: number;
  total: number;
}

export type RouteReply = WorkerReply<RouteProgress, PlannedLeg[]>;
