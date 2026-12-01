import { fromTimeInput, toTimeInput } from '../domain/clockTime';
import { hasOptions, type Stop } from '../domain/Stop';
import { ClearableField } from './ClearableField';
import { CHECK_LABEL, CHECKBOX, FIELD, FIELD_LABEL } from './fieldStyles';

export interface OtherStop {
  index: number;
  name: string;
}

interface Props {
  stop: Stop;
  /** The number it has in the list now, offered as a fixed position. */
  number: number;
  others: readonly OtherStop[];
  defaultServiceMinutes: number;
  onChange: (change: Partial<Stop>) => void;
  /** Takes every option off, keeping the place and its name. */
  onClear: () => void;
  onDone: () => void;
}

/** The options of one stop. */
export function StopRules({ stop, number, others, defaultServiceMinutes, onChange, onClear, onDone }: Props) {
  const place = typeof stop.place === 'number' ? 'fixed' : (stop.place ?? 'any');
  const fixedAt = typeof stop.place === 'number' ? stop.place : number;
  return (
    <div className="mb-3 grid grid-cols-2 gap-2.5 rounded-xl bg-tint p-3">
      <label className={`${FIELD_LABEL} col-span-2`}>
        Name
        <input
          className={FIELD}
          value={stop.name ?? ''}
          placeholder="Not saved in the page address"
          onChange={(event) => onChange({ name: event.target.value || undefined })}
        />
      </label>
      <label className={`${CHECK_LABEL} col-span-2`}>
        <input
          type="checkbox"
          className={CHECKBOX}
          checked={stop.priority === true}
          onChange={(event) => onChange({ priority: event.target.checked || undefined })}
        />
        Priority: serve early if practical
      </label>
      <label className={FIELD_LABEL}>
        Position
        <select
          className={FIELD}
          value={place}
          onChange={(event) => {
            const { value } = event.target;
            onChange({
              place: value === 'first' || value === 'last' ? value : value === 'fixed' ? fixedAt : undefined,
            });
          }}
        >
          <option value="any">Any</option>
          <option value="first">Among the first</option>
          <option value="last">Among the last</option>
          <option value="fixed">Always number {fixedAt}</option>
        </select>
      </label>
      <label className={FIELD_LABEL}>
        Visit after
        <select
          className={FIELD}
          value={stop.after ?? ''}
          onChange={(event) => onChange({ after: event.target.value ? Number(event.target.value) : undefined })}
        >
          <option value="">No rule</option>
          {others.map((other) => (
            <option key={other.index} value={other.index}>
              {other.name}
            </option>
          ))}
        </select>
      </label>
      <ClearableField
        label="Arrive from"
        clearLabel="Remove the earliest arrival"
        filled={stop.from !== undefined}
        onClear={() => onChange({ from: undefined })}
      >
        <input
          type="time"
          className={FIELD}
          value={toTimeInput(stop.from)}
          onChange={(event) => onChange({ from: fromTimeInput(event.target.value) })}
        />
      </ClearableField>
      <ClearableField
        label="Arrive by"
        clearLabel="Remove the deadline"
        filled={stop.to !== undefined}
        onClear={() => onChange({ to: undefined })}
      >
        <input
          type="time"
          className={FIELD}
          value={toTimeInput(stop.to)}
          onChange={(event) => onChange({ to: fromTimeInput(event.target.value) })}
        />
      </ClearableField>
      <ClearableField
        label="Minutes here"
        clearLabel="Use the usual minutes"
        filled={stop.serviceMinutes !== undefined}
        onClear={() => onChange({ serviceMinutes: undefined })}
      >
        <input
          type="number"
          min={0}
          max={480}
          className={FIELD}
          value={stop.serviceMinutes ?? ''}
          placeholder={String(defaultServiceMinutes)}
          onChange={(event) => {
            const value = event.target.value === '' ? undefined : Math.round(Number(event.target.value));
            onChange({ serviceMinutes: value === undefined ? undefined : Math.min(480, Math.max(0, value)) });
          }}
        />
      </ClearableField>
      <div className="col-span-2 flex items-center justify-between gap-2 border-t border-line pt-2">
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-accent underline underline-offset-4 disabled:text-muted disabled:no-underline disabled:opacity-60"
          disabled={!hasOptions(stop)}
          onClick={onClear}
        >
          Clear this stop’s options
        </button>
        <button
          type="button"
          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent"
          onClick={onDone}
        >
          Done
        </button>
      </div>
    </div>
  );
}
