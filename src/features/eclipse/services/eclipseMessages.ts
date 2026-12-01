import type { Feature } from 'geojson';
import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { Eclipse } from '../domain/eclipse';
import type { LunarEclipse } from '../domain/lunarEclipse';

export type ShapeJob =
  | { type: 'solar'; eclipse: Eclipse }
  | { type: 'lunar'; eclipse: LunarEclipse }
  /** The shadow of one moment, for watching the eclipse go by. */
  | { type: 'shadow'; of: 'solar' | 'lunar'; ms: number };

export interface ShapeRequest {
  id: number;
  job: ShapeJob;
}

export type ShapeMessage = ShapeRequest | CancelMessage;

export type ShapeReply = WorkerReply<never, Feature[]>;
