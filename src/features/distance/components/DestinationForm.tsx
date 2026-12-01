import { type SubmitEvent, useState } from 'react';
import { vincentyDirect } from '../../../shared/geo/geodesy';
import type { LatLon } from '../../../shared/geo/LatLon';
import { DISTANCE_UNITS, type DistanceUnit } from '../../../shared/path/distanceUnits';

/** Half way round the world: further than this there is a shorter way the other way. */
const MAX_METRES = 20_000_000;

interface Props {
  /** Where to set off from: the last point of the path, if there is one and room for another. */
  from: LatLon | undefined;
  unit: DistanceUnit;
  onAdd: (point: LatLon) => void;
}

const FIELD = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 text-sm tabular-nums';

/** Where a bearing leads: adds the point a given distance from the last one. */
export function DestinationForm({ from, unit, onAdd }: Props) {
  const [distance, setDistance] = useState('');
  const [bearing, setBearing] = useState('');
  const [problem, setProblem] = useState(false);
  if (!from) return null;

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const metres = Number(distance) * DISTANCE_UNITS[unit].metres;
    const degrees = Number(bearing);
    const valid =
      distance.trim() !== '' && bearing.trim() !== '' && metres > 0 && metres <= MAX_METRES && Number.isFinite(degrees);
    setProblem(!valid);
    if (valid) onAdd(vincentyDirect(from, degrees, metres));
  };

  return (
    <details className="text-sm">
      <summary className="min-h-10 cursor-pointer font-medium text-accent">Go a distance on a bearing</summary>
      <form className="flex flex-col gap-1.5 pt-1" onSubmit={submit} noValidate>
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <label className="flex flex-col gap-1 text-xs text-muted">
            Distance, {unit}
            <input
              className={FIELD}
              inputMode="decimal"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Bearing, degrees
            <input className={FIELD} inputMode="decimal" value={bearing} onChange={(e) => setBearing(e.target.value)} />
          </label>
          <button type="submit" className="min-h-11 rounded-xl border border-line px-3 font-semibold hover:bg-tint">
            Go
          </button>
        </div>
        {problem && (
          <p role="alert" className="text-route">
            Enter a distance up to half way round the world, and a bearing such as 90 for east.
          </p>
        )}
      </form>
    </details>
  );
}
