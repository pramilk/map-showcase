import type { LatLon } from '../../../shared/geo/LatLon';
import type { TravelMode } from '../../../shared/routing/travelModes';
import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { Reach } from './ReachCalculator';

export interface ReachJob {
  origin: LatLon;
  minutes: number;
  modes: readonly TravelMode[];
  /**
   * How much longer each way takes at the speed chosen under Settings than at the usual one; 1 where left out. The
   * roads are searched at the usual speed, for the time asked divided by this.
   */
  paces?: Partial<Record<TravelMode, number>>;
}

export interface ReachRequest {
  id: number;
  archiveUrl: string;
  job: ReachJob;
}

export type ReachMessage = ReachRequest | CancelMessage;

/** Each area is sent as soon as it is ready, as progress. */
export type ReachReply = WorkerReply<Reach, Reach[]>;
