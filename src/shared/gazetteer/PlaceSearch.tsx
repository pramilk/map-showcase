import { type FocusEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { Geocoder } from '../geocode/Geocoder';
import type { AddressSuggestion, SuggestHint } from '../geocode/geocodeApi';
import type { Suggester } from '../geocode/Suggester';
import { siteGeocoder, siteSuggester } from '../geocode/siteServices';
import { isAddressLike } from '../places/matchSavedPlaces';
import { type Place, resolvePlace } from './cities';

const MIN_TYPED = 3;
/** Wait for a pause in typing before asking. */
const SUGGEST_DELAY_MS = 250;

interface Props {
  onPlace: (place: Place) => void;
  suggester?: Suggester;
  geocoder?: Geocoder;
  label?: string;
  placeholder?: string;
  /** Street addresses too, not only towns and cities. */
  addresses?: boolean;
  /** Where the map is looking, so that nearby places are suggested first. */
  hint?: () => SuggestHint;
  /** What the box says when the place was set some other way, such as by a click on the map. */
  shown?: string | null;
  /** A box without its label above or its button: for a pair of boxes, with something before each, such as a pin. */
  compact?: { before: ReactNode };
  /** Called when the box is emptied with its clear button. */
  onClear?: () => void;
}

/**
 * A box for a city, found as it is typed, or for coordinates. Towns and cities are suggested by Bing Maps, through this
 * site, as the typing pauses; a position typed in, or a city of the short built-in list, needs no one's help.
 */
export function PlaceSearch({
  onPlace,
  suggester = siteSuggester,
  geocoder = siteGeocoder,
  label = 'City or latitude, longitude',
  placeholder = 'Madrid',
  addresses = false,
  hint,
  shown,
  compact,
  onClear,
}: Props) {
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<readonly AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = useId();
  // Until the script runs, sending the form would only reload the page, so it waits.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  // A place set elsewhere is named in the box, unless the box is being typed in.
  useEffect(() => {
    if (shown !== undefined && document.activeElement !== input.current) setText(shown ?? '');
  }, [shown]);

  // Ask for places once typing pauses, and drop an answer that is overtaken by more typing. The hint is read when
  // asking, not a reason to ask again.
  const hintRef = useRef(hint);
  hintRef.current = hint;
  useEffect(() => {
    const typed = text.trim();
    if (!ready || typed.length < MIN_TYPED || !isAddressLike(typed)) {
      setSuggestions([]);
      return;
    }
    const cancel = new AbortController();
    const timer = setTimeout(() => {
      suggester
        .suggest(typed, cancel.signal, { ...hintRef.current?.(), places: !addresses })
        .then((list) => cancel.signal.aborted || setSuggestions(list))
        .catch(() => undefined);
    }, SUGGEST_DELAY_MS);
    return () => {
      clearTimeout(timer);
      cancel.abort();
    };
  }, [text, ready, suggester, addresses]);

  /** Finds a place by its name, through the Worker, and hands it on. */
  const find = async (name: string) => {
    setBusy(true);
    setProblem(null);
    try {
      const [best] = await geocoder.search(name);
      if (best) {
        setText(name);
        setSuggestions([]);
        setOpen(false);
        onPlace({ lat: best.lat, lon: best.lon, name });
      } else setProblem('That place could not be found. Try another spelling, enter coordinates or click the map.');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const showing = open && suggestions.length > 0;
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const choose = (index: number) => {
    const picked = suggestions[index];
    if (picked) void find(picked.text);
  };
  /** Moves between the box and the suggestions under it with the arrow keys. */
  const move = (from: number, step: number) => {
    const buttons = list.current?.querySelectorAll('button');
    const next = from + step;
    (next < 0 ? input.current : buttons?.[next])?.focus();
  };
  /** Focus going from the box to its list, or back, keeps the list; going anywhere else closes it. */
  const leave = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null;
    if (!to || (to !== input.current && !list.current?.contains(to))) setOpen(false);
  };

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        // Coordinates and the built-in cities answer at once; anything else is looked up.
        const known = resolvePlace(text);
        if (known) {
          setProblem(null);
          setOpen(false);
          onPlace(known);
        } else if (text.trim()) void find(suggestions[0]?.text ?? text.trim());
      }}
    >
      <label
        htmlFor={id}
        className={compact ? 'sr-only' : 'text-xs font-semibold tracking-[0.08em] text-muted uppercase'}
      >
        {label}
      </label>
      <div className="relative flex items-center gap-2">
        {compact?.before}
        <span className="relative flex min-w-0 flex-1">
          <input
            ref={input}
            id={id}
            disabled={!ready}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-panel py-0 pr-9 pl-3 text-sm"
            placeholder={placeholder}
            autoComplete="off"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setProblem(null);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={leave}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && showing) {
                event.preventDefault();
                move(-1, 1);
              } else if (event.key === 'Escape') setOpen(false);
            }}
          />
          {text && (
            <button
              type="button"
              aria-label={`Clear ${label}`}
              title="Clear"
              onClick={() => {
                setText('');
                setSuggestions([]);
                setProblem(null);
                onClear?.();
                input.current?.focus();
              }}
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </span>
        <button
          type="submit"
          disabled={!ready || busy}
          className={`min-h-11 cursor-pointer rounded-xl bg-accent px-4 font-semibold text-on-accent disabled:cursor-default disabled:opacity-60 ${compact ? 'sr-only' : ''}`}
        >
          {busy ? 'Finding…' : 'Go'}
        </button>
        {showing && (
          <ul
            ref={list}
            aria-label="Suggested places"
            className="absolute top-full right-0 left-0 z-20 mt-1 rounded-xl border border-line bg-panel p-1 shadow-lg"
          >
            {suggestions.map((suggestion, index) => (
              <li key={suggestion.text}>
                <button
                  type="button"
                  className="flex min-h-11 w-full cursor-pointer items-center rounded-lg px-2 text-left text-sm hover:bg-tint focus-visible:bg-tint"
                  // Pressing an option must not take focus from the box first, or the list would close before the click.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                  onBlur={leave}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      move(index, event.key === 'ArrowDown' ? 1 : -1);
                    } else if (event.key === 'Escape') {
                      setOpen(false);
                      input.current?.focus();
                    }
                  }}
                >
                  {suggestion.text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-xs text-route">
          {problem}
        </p>
      )}
    </form>
  );
}
