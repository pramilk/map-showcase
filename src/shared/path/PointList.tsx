import { RemoveButton } from '../components/RemoveButton';
import { StopMarker } from '../components/StopMarker';
import { formatPoint } from '../url/formatPoint';
import { type DistanceUnit, formatBearing, formatDistance } from './distanceUnits';
import { formatDuration } from './formatDuration';
import type { GeoPath } from './GeoPath';
import type { DrawnLeg } from './PathGeometry';

interface Props {
  route: GeoPath;
  legs: readonly DrawnLeg[];
  unit: DistanceUnit;
  /** The address of each point, by `formatPoint`, for those found. */
  names?: ReadonlyMap<string, string>;
  onRemove: (index: number) => void;
}

/** The points drawn as a route: numbered stops joined by a line, with each leg written on the way to its stop. */
export function PointList({ route, legs, unit, names, onRemove }: Props) {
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
        const address = names?.get(formatPoint(point));
        const coordinates = `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`;
        return (
          // Points have no identity beyond their position in the list.
          // biome-ignore lint/suspicious/noArrayIndexKey: rows hold no state
          <li key={index} className="group relative flex items-end gap-3 text-sm">
            {leg && <span aria-hidden="true" className="absolute top-0 bottom-8 left-3 w-0.5 bg-route-line/50" />}
            {index < route.points.length - 1 && (
              <span aria-hidden="true" className="absolute bottom-0 left-3 h-3 w-0.5 bg-route-line/50" />
            )}
            <span className="mb-2.5">
              <StopMarker label={index + 1} />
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
              {address ? (
                <>
                  <span className="line-clamp-2 leading-snug font-medium break-words">{address}</span>
                  <span className="text-xs text-muted tabular-nums">{coordinates}</span>
                </>
              ) : (
                <span className="font-medium tabular-nums">{coordinates}</span>
              )}
            </span>
            <span className="mb-0.5">
              <RemoveButton label={`Remove point ${index + 1}`} onClick={() => onRemove(index)} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
