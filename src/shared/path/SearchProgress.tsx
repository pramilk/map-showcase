import type { DrawnPath } from './useDrawnPath';

/** Progress and elapsed time while a route is being found. */
export function SearchProgress({ searching, problem }: Pick<DrawnPath, 'searching' | 'problem'>) {
  if (problem) {
    return (
      <p role="alert" className="text-sm text-route">
        {problem}
      </p>
    );
  }
  if (!searching) return null;
  const { done, total, seconds } = searching;
  return (
    <div role="status" className="flex flex-col gap-1.5 text-sm text-muted">
      <span className="tabular-nums">
        Finding the way, part {Math.min(done + 1, total)} of {total} · {seconds} s
      </span>
      <progress className="h-1.5 w-full accent-accent" max={total} value={done || undefined} />
    </div>
  );
}
