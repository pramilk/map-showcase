import { type FocusEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { Geocoder } from '../../../shared/geocode/Geocoder';
import type { AddressSuggestion, SuggestHint } from '../../../shared/geocode/geocodeApi';
import type { Suggester } from '../../../shared/geocode/Suggester';
import { isAddressLike, matchSavedPlaces } from '../../../shared/places/matchSavedPlaces';
import type { SavedPlace } from '../../../shared/places/SavedPlace';
import { lookUpPlaces } from '../domain/lookUpPlaces';
import { type ListedPlace, parseStopList } from '../domain/parseStopList';

const MAX_ROWS = 6;
/** Saved places come first in the list, but only a couple, so that suggestions are not pushed out of sight. */
const MAX_SAVED_WITH_SUGGESTIONS = 2;
const MIN_SUGGEST = 3;
/** Wait for a pause in typing before asking. */
const SUGGEST_DELAY_MS = 250;
/** Free address data places a house by estimate, which the driver needs to know. */
const ESTIMATE = 'Address positions are estimated along the street and can be 100 m off. Drag the pin to the door.';

const OPTION =
  'flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-tint focus-visible:bg-tint';

interface Props {
  disabled: boolean;
  onAdd: (places: (ListedPlace & { priority?: boolean | undefined })[]) => void;
  geocoder: Geocoder;
  /** Completes the address being typed, below any saved places. */
  suggester?: Suggester | undefined;
  /** Where the map is looking and where the visitor is, read when asking, so that nearby places come first. */
  getHint?: (() => SuggestHint) | undefined;
  /** Saved places to offer while an address is typed. */
  saved?: readonly SavedPlace[];
  /** Names the box for those who cannot see it. */
  label?: string;
  /** What the button says. */
  action?: string;
  /** What the empty box suggests. */
  placeholder?: string;
  /** Sits beside the button: the other way of adding places. */
  children?: ReactNode;
}

/**
 * A box for an address or coordinates, which grows when a list is pasted into it: the other way besides clicking the
 * map. Enter adds; Shift+Enter starts a new line.
 */
export function PasteStops(props: Props) {
  const { disabled, onAdd, geocoder, suggester, label = 'Type or paste places', action = 'Add', children } = props;
  const { saved = [] } = props;
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<readonly AddressSuggestion[]>([]);
  const id = useId();
  const needsLookUp = parseStopList(text).unread.length > 0;

  // Offered for the line being typed, which is the last.
  const lines = text.split('\n');
  const typed = lines.at(-1) ?? '';
  // Closed when focus leaves the box, and open again when it returns or more is typed.
  const [open, setOpen] = useState(true);
  const quiet = disabled || searching || !open;
  const found = quiet ? [] : matchSavedPlaces(saved, typed);
  const matches = suggester ? found.slice(0, MAX_SAVED_WITH_SUGGESTIONS) : found;
  const completions = quiet ? [] : suggestions;
  const offeredCount = matches.length + completions.length;
  const box = useRef<HTMLTextAreaElement>(null);
  const offered = useRef<HTMLDivElement>(null);
  // Read when asking, not a reason to ask again: the map moves while an address is typed.
  const getHint = useRef(props.getHint);
  getHint.current = props.getHint;

  // Ask for completions once typing pauses, and drop an answer that is overtaken by more typing.
  useEffect(() => {
    const wanted = suggester && !disabled && typed.trim().length >= MIN_SUGGEST && isAddressLike(typed);
    if (!wanted) {
      setSuggestions([]);
      return;
    }
    const cancel = new AbortController();
    const timer = setTimeout(() => {
      suggester
        .suggest(typed.trim(), cancel.signal, getHint.current?.())
        .then((list) => cancel.signal.aborted || setSuggestions(list))
        .catch(() => undefined);
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      cancel.abort();
    };
  }, [suggester, disabled, typed]);

  /** Focus moving from the box into its list keeps the list; anywhere else closes it. */
  const closeUnlessInside = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !offered.current?.contains(next)) setOpen(false);
  };

  const hasOffers = offeredCount > 0;
  useEffect(() => {
    const list = offered.current;
    // The list is only there while something is offered.
    if (!hasOffers || !list) return;
    // Pressing an option must not take focus from the box first, or the list would close before the click.
    const keepFocus = (event: MouseEvent) => event.preventDefault();
    const leave = (event: globalThis.FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !(list.contains(next) || next === box.current)) setOpen(false);
    };
    list.addEventListener('mousedown', keepFocus);
    list.addEventListener('focusout', leave);
    return () => {
      list.removeEventListener('mousedown', keepFocus);
      list.removeEventListener('focusout', leave);
    };
  }, [hasOffers]);

  /** The text without the line just chosen, ready for the next. */
  const withoutLast = () => {
    const rest = lines.slice(0, -1);
    return rest.length > 0 ? `${rest.join('\n')}\n` : '';
  };

  const pick = ({ point, name, priority }: SavedPlace) => {
    onAdd([{ point, name, priority }]);
    setText(withoutLast());
    setSuggestions([]);
    setMessage(null);
    box.current?.focus();
  };

  /** A suggestion has no position yet: it is looked up now that it is chosen. */
  const pickSuggestion = async ({ text: chosen }: AddressSuggestion) => {
    if (searching) return;
    setSearching(true);
    setMessage(null);
    try {
      const [best] = await geocoder.search(chosen);
      if (best) {
        onAdd([{ point: { lat: best.lat, lon: best.lon }, name: chosen }]);
        setText(withoutLast());
        setSuggestions([]);
        setMessage({ text: ESTIMATE, problem: false });
      } else setMessage({ text: 'That place could not be found. Click the map instead.', problem: true });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : String(error), problem: true });
    } finally {
      setSearching(false);
      box.current?.focus();
    }
  };

  /** The arrow keys move between the box and what is offered under it. */
  const move = (event: KeyboardEvent, from: number) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || offeredCount === 0) return;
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
        placeholder={props.placeholder ?? 'Street address, city, state\nor latitude, longitude'}
        title="A US street address, or latitude, longitude and a name; one place per line"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setMessage(null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={closeUnlessInside}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') move(event, -1);
          if (event.key !== 'Enter' || event.shiftKey) return;
          event.preventDefault();
          void add();
        }}
        aria-describedby={`${id}-note`}
      />
      {offeredCount > 0 && (
        <div ref={offered} className="rounded-xl border border-line bg-panel p-1">
          {matches.length > 0 && (
            <ul aria-label="From your saved places">
              {matches.map((place, index) => (
                <li key={place.id}>
                  <button
                    type="button"
                    className={OPTION}
                    onClick={() => pick(place)}
                    onKeyDown={(event) => move(event, index)}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                      className="size-4 shrink-0 text-accent"
                      fill="currentColor"
                    >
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
          {completions.length > 0 && (
            <ul aria-label="Suggested addresses" className={matches.length > 0 ? 'mt-1 border-t border-line pt-1' : ''}>
              {completions.map((suggestion, index) => (
                <li key={suggestion.text}>
                  <button
                    type="button"
                    className={OPTION}
                    onClick={() => void pickSuggestion(suggestion)}
                    onKeyDown={(event) => move(event, matches.length + index)}
                  >
                    <svg
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    >
                      <path d="M10 18s5.5-5.2 5.5-9.5a5.5 5.5 0 1 0-11 0C4.5 12.8 10 18 10 18z" />
                      <circle cx="10" cy="8.5" r="1.8" />
                    </svg>
                    <span className="line-clamp-2 min-w-0 flex-1 break-words">{suggestion.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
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
        {message?.text ?? (needsLookUp ? 'Addresses are looked up through this site by an address service.' : '')}
      </p>
    </div>
  );
}
