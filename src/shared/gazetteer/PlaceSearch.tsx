import { useEffect, useId, useState } from 'react';
import { CITIES, type Place, resolvePlace } from './cities';

/** A box for a city from the bundled list, or coordinates. Nothing typed here is sent anywhere. */
export function PlaceSearch({ onPlace }: { onPlace: (place: Place) => void }) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(false);
  const id = useId();
  // Until the script runs, sending the form would only reload the page, so it waits.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        const place = resolvePlace(text);
        setProblem(!place);
        if (place) onPlace(place);
      }}
    >
      <label htmlFor={id} className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        City or latitude, longitude
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          disabled={!ready}
          list={`${id}-cities`}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 text-sm"
          placeholder="Madrid"
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setProblem(false);
          }}
        />
        <button
          type="submit"
          disabled={!ready}
          className="min-h-11 cursor-pointer rounded-xl bg-accent px-4 font-semibold text-on-accent"
        >
          Go
        </button>
      </div>
      <datalist id={`${id}-cities`}>
        {CITIES.map((city) => (
          <option key={city.label} value={city.label} />
        ))}
      </datalist>
      {problem && (
        <p role="alert" className="text-xs text-route">
          That city is not in the list. Try a larger one nearby, enter coordinates or click the map.
        </p>
      )}
    </form>
  );
}
