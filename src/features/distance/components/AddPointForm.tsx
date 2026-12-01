import { type SubmitEvent, useState } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import { parseLatLon } from '../../../shared/geo/parseLatLon';

interface Props {
  disabled: boolean;
  onAdd: (point: LatLon) => void;
}

/** Typed entry: the keyboard alternative to clicking the map. */
export function AddPointForm({ disabled, onAdd }: Props) {
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const point = parseLatLon(text);
    setInvalid(!point);
    if (!point) return;
    onAdd(point);
    setText('');
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5" noValidate>
      <label htmlFor="point" className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        Latitude, longitude
      </label>
      <div className="flex rounded-xl border border-line bg-panel p-1 focus-within:border-accent">
        <input
          id="point"
          className="min-h-10 min-w-0 flex-1 bg-transparent px-2.5 text-sm tabular-nums outline-none"
          placeholder="47.6062, -122.3321"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'point-error' : undefined}
        />
        <button
          type="submit"
          disabled={disabled}
          className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
        >
          Add
        </button>
      </div>
      {invalid && (
        <p id="point-error" role="alert" className="text-sm text-route">
          Enter decimal degrees, such as 47.6062, -122.3321.
        </p>
      )}
    </form>
  );
}
