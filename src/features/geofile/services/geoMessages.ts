import type { ToolResult } from '../../../shared/geodata/toolResult';
import type { CancelMessage, WorkerReply } from '../../../shared/workers/workerMessages';
import type { GeoAnalysis, GeoRequest } from '../domain/analyzeGeo';

export interface GeoMessageRequest {
  id: number;
  request: GeoRequest;
}

export type GeoMessage = GeoMessageRequest | CancelMessage;

export type GeoReply = WorkerReply<never, ToolResult<GeoAnalysis>>;
