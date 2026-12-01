import { useState } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { StopMarker } from '../../../shared/components/StopMarker';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { formatClock } from '../domain/clockTime';
import type { Stop } from '../domain/Stop';
import { stopLabels, stopName, stopTags } from '../domain/stopText';
import { StopRow } from './StopRow';
import { StopRules } from './StopRules';

interface Props {
  draft: DeliveryDraft;
  plan: DeliveryPlan | null;
  onChange: (draft: DeliveryDraft) => void;
  /** Offered while there is nothing yet. */
  onExample: () => void;
}

/** The start, then the stops: in visiting order once planned, otherwise as entered. */
export function StopList({ draft, plan, onChange, onExample }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  const { start, stops, settings } = draft;
  if (!start && stops.length === 0) {
    return (
      <div className="flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm">
        <p className="text-muted">Click the map where the driver starts, then click each delivery.</p>
        <button
          type="button"
          className="min-h-11 font-semibold text-accent underline underline-offset-4"
          onClick={onExample}
        >
          Show an example in Seattle
        </button>
      </div>
    );
  }
  const labels = stopLabels(stops, plan);
  const numberOf = (index: number) => Number(labels[index]) || index + 1;
  const titled = (index: number) => `${labels[index]}. ${stopName(stops[index] as Stop)}`;
  const order = plan
    ? [...plan.visits.map((visit) => visit.stop), ...plan.leftOut.map(({ stop }) => stop)]
    : stops.map((_, index) => index);

  return (
    <ol aria-label="Stops" className="flex flex-col">
      {start ? (
        <li className="flex min-h-12 items-center gap-3 text-sm">
          <StopMarker label="S" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium">Start</span>
            <span className="text-xs text-muted tabular-nums">{stopName({ point: start })}</span>
          </span>
          <span className="font-semibold tabular-nums">{plan && formatClock(settings.departAt)}</span>
          <RemoveButton label="Remove the start" onClick={() => onChange(draft.withStart(null))} />
        </li>
      ) : (
        <li className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">Click the map to set a new start.</li>
      )}
      {order.map((index) => {
        const stop = stops[index];
        if (!stop) return null;
        const visit = plan?.visits.find((candidate) => candidate.stop === index);
        return (
          <StopRow
            // Stops have no identity beyond their position in the draft.
            key={index}
            marker={labels[index] ?? index + 1}
            name={stopName(stop)}
            time={visit && formatClock(visit.arrive / 60)}
            tags={stopTags(stop, visit, plan?.leftOut.some((left) => left.stop === index) ?? false, titled)}
            open={open === index}
            onToggle={() => setOpen(open === index ? null : index)}
            removeLabel={`Remove stop ${labels[index]}`}
            onRemove={() => {
              setOpen(null);
              onChange(draft.removeStop(index));
            }}
          >
            <StopRules
              stop={stop}
              number={numberOf(index)}
              others={stops.flatMap((_, other) => (other === index ? [] : [{ index: other, name: titled(other) }]))}
              defaultServiceMinutes={settings.serviceMinutes}
              onChange={(change) => onChange(draft.updateStop(index, change))}
            />
          </StopRow>
        );
      })}
    </ol>
  );
}
