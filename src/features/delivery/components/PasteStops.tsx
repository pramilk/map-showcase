import { type ReactNode, useState } from 'react';
import type { Geocoder } from '../../../shared/geocode/Geocoder';
import { lookUpPlaces } from '../domain/lookUpPlaces';
import { type ListedPlace, parseStopList } from '../domain/parseStopList';

const MAX_ROWS = 5;

interface Props {
  disabled: boolean;
  onAdd: (places: ListedPlace[]) => void;
  geocoder: Geocoder;
  /** Sits beside the Add button: the other way of adding places. */
  children?: ReactNode;
}

/**
 * One line for an address or coordinates, which grows when a list is pasted into it: the other way besides clicking
 * the map. Enter adds; Shift+Enter starts a new line.
 */
export function PasteStops({ disabled, onAdd, geocoder, children }: Props) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const needsLookUp = parseStopList(text).unread.length > 0;

  const add = async () => {
    if (disabled || searching || !text.trim()) return;
    setSearching(true);
    setMessage(null);
    try {
      const { places, notFound } = await lookUpPlaces(text, geocoder);
      if (places.length > 0) onAdd(places);
      setText(notFound.join('\n'));
      if (notFound.length > 0) {
        setMessage({
          text: `${notFound.length === 1 ? 'Not found.' : `${notFound.length} lines not found.`} Use a US street address with city and state, or latitude and longitude.`,
          problem: true,
        });
      }
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : String(error), problem: true });
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 items-start rounded-xl border border-line bg-panel p-0.5 focus-within:border-accent">
          <label htmlFor="paste" className="sr-only">
            Type or paste places
          </label>
          <textarea
            id="paste"
            rows={Math.min(MAX_ROWS, text.split('\n').length)}
            className="min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-sm outline-none"
            placeholder="Address or lat, lon"
            title="A US street address, or latitude, longitude and a name; one place per line"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setMessage(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) return;
              event.preventDefault();
              void add();
            }}
            aria-describedby="paste-note"
          />
          <button
            type="button"
            disabled={disabled || searching || !text.trim()}
            className="min-h-10 cursor-pointer rounded-lg bg-tint px-3 text-sm font-semibold disabled:cursor-default disabled:opacity-50"
            onClick={add}
          >
            {searching ? 'Finding…' : 'Add'}
          </button>
        </div>
        {children}
      </div>
      <p id="paste-note" className={`text-xs ${message?.problem ? 'text-route' : 'text-muted'}`} aria-live="polite">
        {message?.text ?? (needsLookUp ? 'Addresses are looked up by the US Census Bureau.' : '')}
      </p>
    </div>
  );
}
