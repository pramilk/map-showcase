import { MapProgress } from '../components/MapProgress';
import type { DrawnPath } from './useDrawnPath';

/** What the page says on the map while a route is being found. */
export function SearchProgress({ searching }: Pick<DrawnPath, 'searching'>) {
  if (!searching) return null;
  const { done, total, seconds } = searching;
  return (
    <MapProgress
      label={`Finding the way, part ${Math.min(done + 1, total)} of ${total}`}
      seconds={seconds}
      done={done}
      total={total}
    />
  );
}

/** A route that could not be found, said in the panel beside the points. */
export function SearchProblem({ problem }: Pick<DrawnPath, 'problem'>) {
  if (!problem) return null;
  return (
    <p role="alert" className="text-sm text-route">
      {problem}
    </p>
  );
}
