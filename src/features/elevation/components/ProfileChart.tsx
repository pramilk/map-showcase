import { type PointerEvent, useState } from 'react';
import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';
import { formatHeight } from '../../../shared/path/formatHeight';
import type { ProfilePoint } from '../hooks/useElevationProfile';

interface Props {
  profile: readonly ProfilePoint[];
  unit: DistanceUnit;
  /** The sample under the pointer, or null when it leaves. */
  onHover: (point: ProfilePoint | null) => void;
}

const WIDTH = 300;
const HEIGHT = 110;
/** A flat path is drawn flat: the chart never spans less than this height. */
const MIN_RANGE_M = 20;

/** Elevation against distance. One series, so the caption names it and there is no legend. */
export function ProfileChart({ profile, unit, onHover }: Props) {
  const [active, setActive] = useState<ProfilePoint | null>(null);
  const length = profile.at(-1)?.metres ?? 0;
  if (length <= 0) return null;

  const heights = profile.map((point) => point.elevation);
  const low = Math.min(...heights);
  const high = Math.max(low + MIN_RANGE_M, ...heights);
  const x = (metres: number) => (metres / length) * WIDTH;
  const y = (elevation: number) => HEIGHT - 4 - ((elevation - low) / (high - low)) * (HEIGHT - 10);
  const line = profile.map((point) => `${x(point.metres).toFixed(1)},${y(point.elevation).toFixed(1)}`).join('L');

  const show = (point: ProfilePoint | null) => {
    setActive(point);
    onHover(point);
  };
  const track = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const metres = ((event.clientX - box.left) / box.width) * length;
    show(
      profile.reduce((best, point) =>
        Math.abs(point.metres - metres) < Math.abs(best.metres - metres) ? point : best,
      ),
    );
  };

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="flex justify-between gap-2 text-xs text-muted tabular-nums">
        <span>
          {active
            ? `${formatHeight(active.elevation, unit)} at ${formatDistance(active.metres, unit)}`
            : 'Elevation along the path'}
        </span>
        <span>{formatHeight(high, unit)}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Elevation profile, from ${formatHeight(low, unit)} to ${formatHeight(Math.max(...heights), unit)}`}
        className="h-28 w-full touch-pan-y"
        onPointerMove={track}
        onPointerDown={track}
        onPointerLeave={() => show(null)}
      >
        <path d={`M0,${HEIGHT}L${line}L${WIDTH},${HEIGHT}Z`} className="fill-route-line/12" />
        <path
          d={`M${line}`}
          fill="none"
          className="stroke-route-line"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path d={`M0 ${HEIGHT - 0.5}H${WIDTH}`} className="stroke-line" vectorEffect="non-scaling-stroke" />
        {active && (
          <path
            d={`M${x(active.metres)} 0V${HEIGHT}`}
            className="stroke-muted"
            vectorEffect="non-scaling-stroke"
            strokeDasharray="3 3"
          />
        )}
      </svg>
      <div className="flex justify-between text-xs text-muted tabular-nums">
        <span>{formatHeight(low, unit)} lowest</span>
        <span>{formatDistance(length, unit)}</span>
      </div>
    </figure>
  );
}
