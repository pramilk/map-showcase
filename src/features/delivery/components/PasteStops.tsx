import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';
import type { Geocoder } from '../../../shared/geocode/Geocoder';
import { matchSavedPlaces } from '../../../shared/places/matchSavedPlaces';
import type { SavedPlace } from '../../../shared/places/SavedPlace';
import { lookUpPlaces } from '../domain/lookUpPlaces';
import { type ListedPlace, parseStopList } from '../domain/parseStopList';

const MAX_ROWS = 6;
/** Free address data places a house by estimate, which the driver needs to know. */
const ESTIMATE = 'Address positions are estimated along the street and can be 100 m off. Drag the pin to the door.';

interface Props {
  disabled: boolean;
  onAdd: (places: (ListedPlace & { priority?: boolean | undefined })[]) => void;
  geocoder: Geocoder;
  /** Saved places to offer while an address is typed. */
  saved?: readonly SavedPlace[];
  /** Names the box for those who cannot see it. */
  label?: string;
  /** What the button says. */
  action?: string;
  /** Sits beside the button: the other way of adding places. */
  children?: ReactNode;
}

/**
 * A box for an address or coordinates, which grows when a list is pasted into it: the other way besides clicking the
 * map. Enter adds; Shift+Enter starts a new line.
 */
export function PasteStops(props: Props) {
  const { disabled, onAdd, geocoder, label = 'Type or paste places', action = 'Add', children, saved = [] } = props;
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const id = useId();
  const needsLookUp = parseStopList(text).unread.length > 0;

  // Offered for the line being typed, which is the last.
  const lines = text.split('\n');
  const matches = disabled || searching ? [] : matchSavedPlaces(saved, lines.at(-1) ?? '');
  const box = useRef<HTMLTextAreaElement>(null);
  const offered = useRef<HTMLUListElement>(null);

  const pick = ({ point, name, priority }: SavedPlace) => {
    onAdd([{ point, name, priority }]);
    setText(lines.slice(0, -1).join('\n'));
    setMessage(null);
    box.current?.focus();
  };

  /** The arrow keys move between the box and what is offered under it. */
  const move = (event: KeyboardEvent, from: number) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || matches.length === 0) return;
    event.preventDefault();
    const buttons = offered.current?.querySelectorAll('button');
    (from + step < 0 ? box.current : buttons?.[from + step])?.focus();
  };

  const add = async () => {
    if (disabled || searching || !text.trim()) return;
    setSearching(true);
    setMessage(null);
    try {
      const lookedUp = parseStopList(text).unread.length;
      const { places, notFound } = await lookUpPlaces(text, geocoder);
      if (places.length > 0) onAdd(places);
      setText(notFound.join('\n'));
      if (notFound.length > 0) {
        setMessage({
          text: `${notFound.length === 1 ? 'Not found.' : `${notFound.length} lines not found.`} Use a US street address with city and state, or latitude and longitude.`,
          problem: true,
        });
      } else if (lookedUp > 0) setMessage({ text: ESTIMATE, problem: false });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : String(error), problem: true });
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        ref={box}
        id={id}
        rows={Math.max(2, Math.min(MAX_ROWS, text.split('\n').length))}
        className="w-full min-w-0 resize-y rounded-xl border border-line bg-panel px-3 py-2.5 text-sm leading-snug outline-none focus:border-accent"
        placeholder={'Street address, city, state\nor latitude, longitude'}
        title="A US street address, or latitude, longitude and a name; one place per line"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setMessage(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') move(event, -1);
          if (event.key !== 'Enter' || event.shiftKey) return;
          event.preventDefault();
          void add();
        }}
        aria-describedby={`${id}-note`}
      />
      {matches.length > 0 && (
        <ul ref={offered} aria-label="From your saved places" className="rounded-xl border border-line bg-panel p-1">
          {matches.map((place, index) => (
            <li key={place.id}>
              <button
                type="button"
                className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-tint focus-visible:bg-tint"
                onClick={() => pick(place)}
                onKeyDown={(event) => move(event, index)}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 shrink-0 text-accent" fill="currentColor">
                  <path d="M5.5 3h9v14l-4.5-3.2L5.5 17z" />
                </svg>
                <span className="line-clamp-2 min-w-0 flex-1 break-words">{place.name}</span>
                {place.priority && (
                  <span className="text-priority" title="Priority">
                    ⚑<span className="sr-only">Priority</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || searching || !text.trim()}
          className="min-h-11 flex-1 cursor-pointer rounded-xl bg-tint px-3 text-sm font-semibold disabled:cursor-default disabled:opacity-50"
          onClick={add}
        >
          {searching ? 'Finding…' : action}
        </button>
        {children}
      </div>
      <p id={`${id}-note`} className={`text-xs ${message?.problem ? 'text-route' : 'text-muted'}`} aria-live="polite">
        {message?.text ?? (needsLookUp ? 'Addresses are looked up by the US Census Bureau.' : '')}
      </p>
    </div>
  );
}
