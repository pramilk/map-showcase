import type { CancelMessage, WorkerReply } from './workerMessages';

/** The part of `Worker` the client uses. */
export interface ClientWorker<Message, Progress, Result> {
  postMessage(message: Message | CancelMessage): void;
  onmessage: ((event: { data: WorkerReply<Progress, Result> }) => void) | null;
  onerror: (() => void) | null;
  terminate(): void;
}

export interface WorkerClientOptions {
  /** What to say when the worker itself fails. */
  crashed: string;
  /** Tell the worker about a cancelled request, for one that can stop part way. */
  sendCancel?: boolean;
}

/** A cancelled request still running after this long is stopped by ending the worker. */
const ABANDONED_MS = 4000;

/**
 * The page's side of a long-lived worker that answers one request at a time. The worker starts with the first request.
 * A cancelled request is left to finish, or to notice, if that is quick, which keeps what the worker has downloaded;
 * ending the worker is the only way to stop a slow one.
 */
export class WorkerClient<Message extends object, Progress, Result> {
  readonly #create: () => ClientWorker<Message, Progress, Result>;
  readonly #options: WorkerClientOptions;
  #worker: ClientWorker<Message, Progress, Result> | undefined;
  /** Cancelled requests the worker has not finished, with the timer that will stop it. */
  readonly #abandoned = new Map<number, ReturnType<typeof setTimeout>>();
  #nextId = 1;

  constructor(create: () => ClientWorker<Message, Progress, Result>, options: WorkerClientOptions) {
    this.#create = create;
    this.#options = options;
  }

  request(message: () => Message, signal: AbortSignal, onProgress: (progress: Progress) => void): Promise<Result> {
    if (signal.aborted) return Promise.reject(signal.reason);
    this.#worker ??= this.#create();
    const worker = this.#worker;
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const stop = () => {
        this.#abandoned.set(
          id,
          setTimeout(() => this.#discard(), ABANDONED_MS),
        );
        if (this.#options.sendCancel) worker.postMessage({ id, type: 'cancel' });
        reject(signal.reason);
      };
      const finish = () => signal.removeEventListener('abort', stop);
      signal.addEventListener('abort', stop);
      worker.onmessage = ({ data }) => {
        if (data.type !== 'progress') {
          clearTimeout(this.#abandoned.get(data.id));
          this.#abandoned.delete(data.id);
        }
        if (data.id !== id) return;
        if (data.type === 'progress') {
          onProgress(data.progress);
          return;
        }
        finish();
        if (data.type === 'done') resolve(data.result);
        else reject(new Error(data.message));
      };
      worker.onerror = () => {
        finish();
        this.#discard();
        reject(new Error(this.#options.crashed));
      };
      worker.postMessage({ id, ...message() });
    });
  }

  #discard(): void {
    for (const timer of this.#abandoned.values()) clearTimeout(timer);
    this.#abandoned.clear();
    this.#worker?.terminate();
    this.#worker = undefined;
  }
}
