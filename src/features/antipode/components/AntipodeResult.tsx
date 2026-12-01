import { nearestCity } from '../../../shared/gazetteer/cities';
import type { LatLon } from '../../../shared/geo/LatLon';
import { DISTANCE_UNITS, type DistanceUnit } from '../../../shared/path/distanceUnits';
import { OVER_SURFACE_M, type Side, THROUGH_EARTH_M } from '../domain/antipode';

interface Props {
  to: LatLon;
  /** Null until the country outlines are in. */
  here: Side | null;
  there: Side | null;
  unit: DistanceUnit;
}

const coordinates = ({ lat, lon }: LatLon) => `${lat.toFixed(4)}, ${lon.toFixed(4)}`;

/** Where the other side is, in a sentence and a few facts. */
export function AntipodeResult({ to, here, there, unit }: Props) {
  const distance = (metres: number) =>
    `${Math.round(metres / DISTANCE_UNITS[unit].metres).toLocaleString('en-US')} ${unit}`;
  const nearest = nearestCity(to);
  const rows: [string, string][] = [
    ['The opposite point', coordinates(to)],
    ...(here ? [['Your point', here.country ?? `In the ${here.ocean}`] as [string, string]] : []),
    ...(nearest
      ? [['Nearest listed city', `${nearest.city.label}, ${distance(nearest.metres)} away`] as [string, string]]
      : []),
    ['Straight through the Earth', distance(THROUGH_EARTH_M)],
    ['Over the surface', distance(OVER_SURFACE_M)],
    ['Sun and seasons', '12 hours apart, seasons reversed'],
  ];
  return (
    <>
      <p role="status" className="rounded-xl bg-tint px-4 py-3 font-display text-lg font-bold tracking-tight">
        {!there && 'Finding what is there…'}
        {there?.country && `The other side of the world is in ${there.country}.`}
        {there?.ocean && `The other side of the world is in the ${there.ocean}.`}
        {there?.land && (
          <span className="mt-1 block font-sans text-sm font-normal text-muted">
            The nearest land is {there.land.country}, about {distance(there.land.metres)} away.
          </span>
        )}
      </p>
      <dl className="text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b border-line py-2 last:border-b-0">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
