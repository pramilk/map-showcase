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
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <label htmlFor="point" className="text-sm font-medium">
        Latitude, longitude
      </label>
      <div className="flex gap-2">
        <input
          id="point"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-panel px-3"
          placeholder="47.6062, -122.3321"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? 'point-error' : undefined}
        />
        <button
          type="submit"
          disabled={disabled}
          className="min-h-11 rounded-lg bg-accent px-4 font-semibold text-on-accent disabled:opacity-50"
        >
          Add
        </button>
      </div>
      {invalid && (
        <p id="point-error" role="alert" className="text-sm">
          Enter decimal degrees, such as 47.6062, -122.3321.
        </p>
      )}
    </form>
  );
}
