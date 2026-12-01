import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress } from '../domain/DeliveryPlan';

export interface PlanRequest {
  id: number;
  archiveUrl: string;
  job: DeliveryJob;
}

export type DeliveryMessage = PlanRequest | CancelMessage;

export type DeliveryReply = WorkerReply<DeliveryProgress, DeliveryPlan>;
