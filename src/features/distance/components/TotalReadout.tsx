import { type DistanceUnit, formatDistance } from '../../../shared/path/distanceUnits';

interface Props {
  metres: number;
  unit: DistanceUnit;
}

/** The answer, set large. */
export function TotalReadout({ metres, unit }: Props) {
  const [value, suffix] = formatDistance(metres, unit).split(' ');
  return (
    <p aria-live="polite" className="flex flex-col">
      <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Total distance</span>
      <strong className="font-display text-[2.6rem] leading-tight font-bold tracking-tight tabular-nums">
        {value} <span className="text-xl font-medium text-muted">{suffix}</span>
      </strong>
    </p>
  );
}
