import { type DayBounds, sunAngle } from '../../../shared/astro/solar';
import type { LatLon } from '../../../shared/geo/LatLon';

const WIDTH = 300;
const HEIGHT = 110;
const STEP_MS = 20 * 60_000;

interface Props {
  bounds: DayBounds;
  place: LatLon;
  instant: number;
}

/** The sun's height through the day: above the middle line it is up. */
export function SunChart({ bounds: { start, end }, place, instant }: Props) {
  const x = (ms: number) => ((ms - start) / (end - start)) * WIDTH;
  const y = (elevation: number) => HEIGHT / 2 - (elevation / 90) * (HEIGHT / 2 - 6);
  const samples: string[] = [];
  for (let ms = start; ms <= end; ms += STEP_MS) {
    samples.push(`${x(ms).toFixed(1)},${y(sunAngle(ms, place).elevation).toFixed(1)}`);
  }
  const now = sunAngle(instant, place).elevation;
  return (
    <figure className="text-xs text-muted">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        role="img"
        aria-label={`The sun’s height through the day. At the chosen time it is ${Math.round(now)} degrees.`}
      >
        <rect y={HEIGHT / 2} width={WIDTH} height={HEIGHT / 2} className="fill-tint" />
        <line x1="0" x2={WIDTH} y1={HEIGHT / 2} y2={HEIGHT / 2} className="stroke-line" />
        <polyline points={samples.join(' ')} fill="none" stroke="#f08c00" strokeWidth="2.5" />
        <circle cx={x(instant)} cy={y(now)} r="5" fill="#ffc21a" stroke="#f08c00" strokeWidth="2" />
      </svg>
      <figcaption className="flex justify-between">
        <span>00:00</span>
        <span>horizon at the middle line</span>
        <span>24:00</span>
      </figcaption>
    </figure>
  );
}
