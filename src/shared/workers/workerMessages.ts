/** What a worker sends back about the request with this id. */
export type WorkerReply<Progress, Result> =
  | { id: number; type: 'progress'; progress: Progress }
  | { id: number; type: 'done'; result: Result }
  | { id: number; type: 'failed'; message: string };

/** Asks a worker to give up on the request with this id. */
export interface CancelMessage {
  id: number;
  type: 'cancel';
}
