import { ProgressStatus } from '../components/ProgressStatus';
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
    <ProgressStatus
      label={`Finding the way, part ${Math.min(done + 1, total)} of ${total}`}
      seconds={seconds}
      done={done}
      total={total}
    />
  );
}
