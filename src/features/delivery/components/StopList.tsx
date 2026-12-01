import { useState } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { StopMarker } from '../../../shared/components/StopMarker';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { formatClock } from '../domain/clockTime';
import type { Stop } from '../domain/Stop';
import { stopLabels, stopName, stopTags } from '../domain/stopText';
import { BulkEditor } from './BulkEditor';
import { SelectableStopRow } from './SelectableStopRow';
import { StopRow } from './StopRow';
import { StopRules } from './StopRules';
import { useReorder } from './useReorder';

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
  /** The ticked stops while several are being changed together; null otherwise. */
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const { start, stops, settings } = draft;
  // In visiting order once planned, otherwise as listed.
  const order = plan
    ? [...plan.visits.map((visit) => visit.stop), ...plan.leftOut.map(({ stop }) => stop)]
    : stops.map((_, index) => index);
  const { list, drag, handle } = useReorder(order.length, (from, to) => {
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    setOpen(null);
    onChange(draft.arrange(next));
  });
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
  const ticked = [...(selected ?? [])].filter((index) => index < stops.length);

  return (
    <div className="flex flex-col gap-1">
      {stops.length > 0 && !selected && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">Flag to serve early. Open for times. Drag the dots to reorder.</p>
          {stops.length > 1 && (
            <button
              type="button"
              className="min-h-10 shrink-0 text-xs font-semibold text-accent underline underline-offset-4"
              onClick={() => {
                setOpen(null);
                setSelected(new Set());
              }}
            >
              Select several
            </button>
          )}
        </div>
      )}
      {settings.keepOrder && stops.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-tint px-3 text-xs">
          <span className="font-semibold">Keeping your order</span>
          <button
            type="button"
            className="min-h-10 font-semibold text-accent underline underline-offset-4"
            onClick={() => onChange(draft.withSettings({ keepOrder: undefined }))}
          >
            Find the best order instead
          </button>
        </div>
      )}
      {selected && (
        <BulkEditor
          count={ticked.length}
          total={stops.length}
          onSelectAll={(all) => setSelected(new Set(all ? stops.keys() : []))}
          onChange={(change) => onChange(draft.updateStops(ticked, change))}
          onClear={() => onChange(draft.clearOptions(ticked))}
          onDone={() => setSelected(null)}
        />
      )}
      <ol ref={list} aria-label="Stops" className="flex flex-col">
        {start ? (
          <li className="stop-row flex min-h-12 items-center gap-2.5 px-1 text-sm">
            <StopMarker label="S" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="line-clamp-2 leading-snug font-medium break-words">{draft.startName ?? 'Start'}</span>
              <span className="text-xs text-muted tabular-nums">
                {draft.startName ? 'Start' : stopName({ point: start })}
              </span>
            </span>
            <span className="font-semibold tabular-nums">{plan && formatClock(settings.departAt)}</span>
            <RemoveButton label="Remove the start" onClick={() => onChange(draft.withStart(null))} narrow />
          </li>
        ) : (
          <li className="rounded-xl bg-tint px-4 py-3 text-sm text-muted">Click the map to set a new start.</li>
        )}
        {order.map((index, position) => {
          const stop = stops[index];
          if (!stop) return null;
          const visit = plan?.visits.find((candidate) => candidate.stop === index);
          const row = {
            marker: labels[index] ?? index + 1,
            name: stopName(stop),
            time: visit && formatClock(visit.arrive / 60),
            tags: stopTags(stop, visit, plan?.leftOut.some((left) => left.stop === index) ?? false, titled),
          };
          // Stops have no identity beyond their position in the draft, which is the key.
          if (selected) {
            return (
              <SelectableStopRow
                key={index}
                {...row}
                selected={selected.has(index)}
                onSelect={(on) => {
                  const next = new Set(selected);
                  if (on) next.add(index);
                  else next.delete(index);
                  setSelected(next);
                }}
              />
            );
          }
          return (
            <StopRow
              key={index}
              {...row}
              reorder={handle(position)}
              drop={
                drag && drag.to === position && drag.from !== position
                  ? drag.from > position
                    ? 'above'
                    : 'below'
                  : undefined
              }
              open={open === index}
              onToggle={() => setOpen(open === index ? null : index)}
              priority={stop.priority === true}
              onPriority={() => onChange(draft.updateStops([index], { priority: stop.priority ? undefined : true }))}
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
                onChange={(change) => onChange(draft.updateStops([index], change))}
                onClear={() => onChange(draft.clearOptions([index]))}
                onDone={() => setOpen(null)}
              />
            </StopRow>
          );
        })}
      </ol>
    </div>
  );
}
