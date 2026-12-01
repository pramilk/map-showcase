import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { DeliveryJob, DeliveryPlan, DeliveryProgress } from '../domain/DeliveryPlan';
import type { PlanCosts } from '../domain/planCosts';

export interface PlanRequest {
  id: number;
  /** The plan itself, or afterwards what its rules cost. */
  want: 'plan' | 'costs';
  archiveUrl: string;
  job: DeliveryJob;
}

export type DeliveryMessage = PlanRequest | CancelMessage;

export type DeliveryResult = DeliveryPlan | PlanCosts;

export type DeliveryReply = WorkerReply<DeliveryProgress, DeliveryResult>;
