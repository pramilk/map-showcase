import { formatDuration } from './formatDuration';
import type { GeoPath } from './GeoPath';
import type { DrawnLeg } from './PathGeometry';
import { type DistanceUnit, formatBearing, formatDistance } from './distanceUnits';

interface Props {
  route: GeoPath;
  legs: readonly DrawnLeg[];
  unit: DistanceUnit;
  onRemove: (index: number) => void;
}

/** The points drawn as a route: numbered stops joined by a line, with each leg written on the way to its stop. */
export function PointList({ route, legs, unit, onRemove }: Props) {
  if (route.points.length === 0) {
    return (
      <p className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">
        Click the map or type coordinates to add the first point.
      </p>
    );
  }
  return (
    <ol aria-label="Points" className="flex flex-col">
      {route.points.map((point, index) => {
        const leg = route.legs[index - 1];
        const drawn = legs[index - 1];
        return (
          // Points have no identity beyond their position in the list.
          // biome-ignore lint/suspicious/noArrayIndexKey: rows hold no state
          <li key={index} className="group relative flex items-end gap-3 text-sm">
            {leg && <span aria-hidden="true" className="absolute top-0 bottom-8 left-3 w-0.5 bg-route/40" />}
            {index < route.points.length - 1 && (
              <span aria-hidden="true" className="absolute bottom-0 left-3 h-3 w-0.5 bg-route/40" />
            )}
            <span className="mb-2.5 flex size-6.5 shrink-0 items-center justify-center rounded-full bg-route text-xs font-semibold text-white tabular-nums">
              {index + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col pb-3">
              {leg && (
                <span className="py-2 text-xs text-muted tabular-nums">
                  {formatDistance(drawn?.metres ?? leg.metres, unit)},{' '}
                  {drawn && drawn.seconds !== null
                    ? formatDuration(drawn.seconds)
                    : `bearing ${formatBearing(leg.bearing)}`}
                </span>
              )}
              <span className="font-medium tabular-nums">
                {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
              </span>
            </span>
            <button
              type="button"
              className="mb-0.5 flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:bg-tint hover:text-ink"
              aria-label={`Remove point ${index + 1}`}
              onClick={() => onRemove(index)}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 3l10 10M13 3L3 13" strokeLinecap="round" />
              </svg>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
