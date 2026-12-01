import { useState } from 'react';
import { fromTimeInput } from '../domain/clockTime';
import type { Stop } from '../domain/Stop';
import { FIELD, FIELD_LABEL } from './fieldStyles';

interface Props {
  /** How many stops are ticked. */
  count: number;
  total: number;
  onSelectAll: (all: boolean) => void;
  onChange: (change: Partial<Stop>) => void;
  onClear: () => void;
  onDone: () => void;
}

const BUTTON = 'min-h-10 rounded-lg border border-line bg-panel px-3 text-sm font-semibold disabled:opacity-50';

/** Gives several stops the same options. A field left empty is left as it is on each stop. */
export function BulkEditor({ count, total, onSelectAll, onChange, onClear, onDone }: Props) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [minutes, setMinutes] = useState('');
  const [place, setPlace] = useState('');

  const change: Partial<Stop> = {
    ...(fromTimeInput(from) !== undefined && { from: fromTimeInput(from) }),
    ...(fromTimeInput(to) !== undefined && { to: fromTimeInput(to) }),
    ...(minutes !== '' && { serviceMinutes: Math.min(480, Math.max(0, Math.round(Number(minutes)))) }),
    ...(place !== '' && { place: place === 'first' || place === 'last' ? place : undefined }),
  };
  const none = count === 0;

  return (
    <section aria-label="Options for the selected stops" className="flex flex-col gap-2.5 rounded-xl bg-tint p-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <strong className="tabular-nums">{count} selected</strong>
        <button
          type="button"
          className="min-h-10 font-semibold text-accent underline underline-offset-4"
          onClick={() => onSelectAll(count < total)}
        >
          {count < total ? 'Select all' : 'Select none'}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={BUTTON} disabled={none} onClick={() => onChange({ priority: true })}>
          Make priority
        </button>
        <button type="button" className={BUTTON} disabled={none} onClick={() => onChange({ priority: undefined })}>
          Remove priority
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <label className={FIELD_LABEL}>
          Arrive from
          <input type="time" className={FIELD} value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className={FIELD_LABEL}>
          Arrive by
          <input type="time" className={FIELD} value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <label className={FIELD_LABEL}>
          Minutes at each
          <input
            type="number"
            min={0}
            max={480}
            className={FIELD}
            value={minutes}
            placeholder="Unchanged"
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
        <label className={FIELD_LABEL}>
          Position
          <select className={FIELD} value={place} onChange={(event) => setPlace(event.target.value)}>
            <option value="">Unchanged</option>
            <option value="any">Any</option>
            <option value="first">Among the first</option>
            <option value="last">Among the last</option>
          </select>
        </label>
      </div>
      <button
        type="button"
        className="min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
        disabled={none || Object.keys(change).length === 0}
        onClick={() => onChange(change)}
      >
        Apply to {count} {count === 1 ? 'stop' : 'stops'}
      </button>
      <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-accent underline underline-offset-4 disabled:opacity-50"
          disabled={none}
          onClick={onClear}
        >
          Clear their options
        </button>
        <button type="button" className={BUTTON} onClick={onDone}>
          Done
        </button>
      </div>
    </section>
  );
}
