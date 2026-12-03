import type { VehicleKind } from '../domain/transitDay';

/** What the live data says of the vehicles shown: how many are running, or null when it could not be had. */
export interface LiveStatus {
  running: number | null;
  vehicle: VehicleKind;
}

const BUS_KINDS: ReadonlySet<VehicleKind> = new Set(['bus', 'trolleybus']);

function counted(count: number, vehicle: VehicleKind): string {
  const bus = BUS_KINDS.has(vehicle);
  if (count === 1) return bus ? '1 bus' : '1 train';
  return `${count} ${bus ? 'buses' : 'trains'}`;
}

/** A line saying how many of the vehicles in view are running now, with a pulsing dot while they are. */
export function LiveNote({
  status,
  where,
  shown = 'shown on the map',
}: {
  status: LiveStatus;
  where: string;
  /** Where they are drawn. */
  shown?: string;
}) {
  const { running, vehicle } = status;
  const live = running !== null && running > 0;
  return (
    <p role="status" className="flex items-center gap-2 text-xs text-muted">
      <span className="relative flex size-2.5 shrink-0 items-center justify-center" aria-hidden="true">
        {live && <span className="absolute size-2.5 rounded-full bg-accent/40 motion-safe:animate-ping" />}
        <span className={`size-2 rounded-full ${live ? 'bg-accent' : 'bg-line'}`} />
      </span>
      <span>
        {running === null
          ? 'Live positions cannot be had just now.'
          : running === 0
            ? `None ${where} is running just now.`
            : `${counted(running, vehicle)} ${where} now, ${shown}.`}
      </span>
    </p>
  );
}
