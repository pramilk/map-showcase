import type { DistanceRoute } from '../domain/DistanceRoute';
import { type DistanceUnit, formatBearing, formatDistance } from '../domain/distanceUnits';

interface Props {
  route: DistanceRoute;
  unit: DistanceUnit;
  onRemove: (index: number) => void;
}

export function PointList({ route, unit, onRemove }: Props) {
  if (route.points.length === 0) {
    return <p className="text-sm text-muted">Click the map or type coordinates to add the first point.</p>;
  }
  return (
    <ol aria-label="Points" className="flex flex-col gap-2">
      {route.points.map((point, index) => {
        const leg = route.legs[index - 1];
        return (
          // Points have no identity beyond their position in the list.
          // biome-ignore lint/suspicious/noArrayIndexKey: rows hold no state
          <li key={index} className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm">
            <span className="font-semibold">{index + 1}</span>
            <span className="flex-1">
              {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
              {leg && (
                <span className="block text-muted">
                  {formatDistance(leg.metres, unit)}, bearing {formatBearing(leg.bearing)}
                </span>
              )}
            </span>
            <button
              type="button"
              className="min-h-11 min-w-11 rounded-lg border border-line"
              aria-label={`Remove point ${index + 1}`}
              onClick={() => onRemove(index)}
            >
              ×
            </button>
          </li>
        );
      })}
    </ol>
  );
}
