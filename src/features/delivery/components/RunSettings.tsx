import { formatClock, fromTimeInput, toTimeInput } from '../domain/clockTime';
import type { DeliverySettings } from '../domain/DeliverySettings';
import { ClearableField } from './ClearableField';
import { CHECK_LABEL, CHECKBOX, FIELD, FIELD_LABEL } from './fieldStyles';

interface Props {
  settings: DeliverySettings;
  onChange: (change: Partial<DeliverySettings>) => void;
}

/** Rules for the whole run, folded away with a summary of what is set. */
export function RunSettings({ settings, onChange }: Props) {
  const { departAt, serviceMinutes, returnToStart, shiftEndsAt } = settings;
  return (
    <details className="group rounded-xl border border-line">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-3 text-sm">
        <span className="font-semibold">Shift</span>
        <span className="min-w-0 flex-1 truncate text-muted">
          {formatClock(departAt)} · {serviceMinutes} min stops{returnToStart ? ' · return' : ''}
        </span>
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="grid grid-cols-2 gap-2.5 border-t border-line p-3">
        <label className={FIELD_LABEL}>
          Leave at
          <input
            type="time"
            className={FIELD}
            value={toTimeInput(departAt)}
            onChange={(event) => {
              const value = fromTimeInput(event.target.value);
              if (value !== undefined) onChange({ departAt: value });
            }}
          />
        </label>
        <ClearableField
          label="Finish by"
          clearLabel="Remove the finish time"
          filled={shiftEndsAt !== undefined}
          onClear={() => onChange({ shiftEndsAt: undefined })}
        >
          <input
            type="time"
            className={FIELD}
            value={toTimeInput(shiftEndsAt)}
            onChange={(event) => onChange({ shiftEndsAt: fromTimeInput(event.target.value) })}
          />
        </ClearableField>
        <label className={FIELD_LABEL}>
          Minutes at each stop
          <input
            type="number"
            min={0}
            max={480}
            className={FIELD}
            value={serviceMinutes}
            onChange={(event) =>
              onChange({ serviceMinutes: Math.min(480, Math.max(0, Math.round(Number(event.target.value)))) })
            }
          />
        </label>
        <label className={`${CHECK_LABEL} self-end`}>
          <input
            type="checkbox"
            className={CHECKBOX}
            checked={returnToStart}
            onChange={(event) => onChange({ returnToStart: event.target.checked })}
          />
          Return to start
        </label>
      </div>
    </details>
  );
}
