import { useState } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { SaveToggle } from '../../../shared/components/SaveToggle';
import { StopMarker } from '../../../shared/components/StopMarker';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { NewPlace, SavedPlace } from '../../../shared/places/SavedPlace';
import { formatPoint } from '../../../shared/url/formatPoint';
import { formatClock } from '../domain/clockTime';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import type { Stop } from '../domain/Stop';
import { stopLabels, stopName, stopTags } from '../domain/stopText';
import { BulkEditor } from './BulkEditor';
import { SelectableStopRow } from './SelectableStopRow';
import { StopRow } from './StopRow';
import { StopRules } from './StopRules';
import { moved, useReorder } from './useReorder';

interface Props {
  draft: DeliveryDraft;
  plan: DeliveryPlan | null;
  onChange: (draft: DeliveryDraft) => void;
  /** Offered while there is nothing yet. */
  onExample: () => void;
  saved: readonly SavedPlace[];
  onSave: (places: readonly NewPlace[]) => void;
  onForget: (id: string) => void;
}

/** The start, then the stops: in visiting order once planned, otherwise as entered. */
export function StopList({ draft, plan, onChange, onExample, saved, onSave, onForget }: Props) {
  const [open, setOpen] = useState<number | null>(null);
  /** The ticked stops while several are being changed together; null otherwise. */
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const { start, stops, settings } = draft;
  // In visiting order once planned, otherwise as listed.
  const order = plan
    ? [...plan.visits.map((visit) => visit.stop), ...plan.leftOut.map(({ stop }) => stop)]
    : stops.map((_, index) => index);
  const { list, drag, handle } = useReorder(order.length, (from, to) => {
    setOpen(null);
    onChange(draft.arrange(moved(order, from, to)));
  });
  const kept = new Set(saved.map((place) => place.id));
  const isSaved = (point: LatLon) => kept.has(formatPoint(point));
  const toggleSaved = (place: NewPlace) =>
    isSaved(place.point) ? onForget(formatPoint(place.point)) : onSave([place]);
  if (!start && stops.length === 0) {
    return (
      <div className="flex flex-col items-start gap-1 rounded-xl bg-tint px-4 py-3 text-sm">
        <p className="flex items-start gap-2.5 text-muted">
          <StopMarker start />
          <span>
            The first place you add is the start, where the driver sets off. Type its address above or click the map,
            then add each delivery.
          </span>
        </p>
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
  // A row is known by its place, so that it can slide to a new position; the same place twice is told apart.
  const seen = new Map<string, number>();
  const ids = stops.map(({ point }) => {
    const at = formatPoint(point);
    const nth = seen.get(at) ?? 0;
    seen.set(at, nth + 1);
    return `${at}#${nth}`;
  });
  // While a row is dragged the others have already made way for it.
  const shown = drag ? moved(order, drag.from, drag.to) : order;
  const ticked = [...(selected ?? [])].filter((index) => index < stops.length);

  return (
    <div className="flex flex-col gap-1">
      {stops.length > 0 && !selected && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">Point at a stop to save, flag or move it. Open for times.</p>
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
      <ol ref={list} aria-label="Stops" className={`flex flex-col ${drag ? 'cursor-grabbing select-none' : ''}`}>
        {start ? (
          <li className="stop-row flex min-h-12 items-center gap-2.5 px-1 text-sm">
            <StopMarker start />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="line-clamp-2 leading-snug font-medium break-words">{draft.startName ?? 'Start'}</span>
              <span className="text-xs text-muted tabular-nums">
                {draft.startName ? 'Start' : stopName({ point: start })}
              </span>
            </span>
            <span className="font-semibold tabular-nums">{plan && formatClock(settings.departAt)}</span>
            <SaveToggle
              saved={isSaved(start)}
              place="the start"
              onToggle={() => toggleSaved({ point: start, name: draft.startName ?? stopName({ point: start }) })}
            />
            <RemoveButton label="Remove the start" onClick={() => onChange(draft.withStart(null))} narrow />
          </li>
        ) : (
          <li className="flex items-center gap-2.5 rounded-xl bg-tint px-3 py-3 text-sm text-muted">
            <StopMarker start />
            <span>The first place you add is the start. Type its address above, or click the map.</span>
          </li>
        )}
        {shown.map((index, position) => {
          const stop = stops[index];
          if (!stop) return null;
          const visit = plan?.visits.find((candidate) => candidate.stop === index);
          const row = {
            marker: labels[index] ?? index + 1,
            name: stopName(stop),
            time: visit && formatClock(visit.arrive / 60),
            tags: stopTags(stop, visit, plan?.leftOut.some((left) => left.stop === index) ?? false, titled),
          };
          if (selected) {
            return (
              <SelectableStopRow
                key={ids[index]}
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
              key={ids[index]}
              id={ids[index] ?? ''}
              {...row}
              reorder={handle(position)}
              lifted={drag?.to === position}
              open={open === index}
              onToggle={() => setOpen(open === index ? null : index)}
              saved={isSaved(stop.point)}
              onSave={() => toggleSaved({ point: stop.point, name: stopName(stop), priority: stop.priority })}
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
