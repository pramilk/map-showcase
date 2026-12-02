import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { SuggestHint } from '../../../shared/geocode/geocodeApi';

interface Props {
  from: LatLon | null;
  to: LatLon | null;
  /** What each box says: the name of the place chosen or found there, or null while there is none. */
  fromName: string | null;
  toName: string | null;
  onFrom: (place: LatLon & { name: string }) => void;
  onTo: (place: LatLon & { name: string }) => void;
  onSwap: () => void;
  onClear: (end: 'from' | 'to') => void;
  hint: () => SuggestHint;
}

function Pin({ label, start }: { label: string; start: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-7 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold text-white ${start ? 'bg-[#1f3a5f]' : 'bg-[#c2490f]'}`}
    >
      {label}
    </span>
  );
}

/** The two ends of a trip, typed or picked on the map, with a button to swap them. */
export function TripEnds({ from, to, fromName, toName, onFrom, onTo, onSwap, onClear, hint }: Props) {
  const shown = (point: LatLon | null, name: string | null) =>
    point ? (name ?? `${point.lat.toFixed(5)}, ${point.lon.toFixed(5)}`) : '';
  return (
    <div className="relative grid grid-cols-[1fr_auto] items-center gap-x-2">
      <div className="flex min-w-0 flex-col gap-2">
        <PlaceSearch
          label="From (A)"
          placeholder="Start: an address, or click the map"
          addresses
          hint={hint}
          shown={shown(from, fromName)}
          compact={{ before: <Pin label="A" start /> }}
          onPlace={onFrom}
          onClear={() => onClear('from')}
        />
        <PlaceSearch
          label="To (B)"
          placeholder="Destination"
          addresses
          hint={hint}
          shown={shown(to, toName)}
          compact={{ before: <Pin label="B" start={false} /> }}
          onPlace={onTo}
          onClear={() => onClear('to')}
        />
      </div>
      <button
        type="button"
        onClick={onSwap}
        disabled={!from && !to}
        aria-label="Swap A and B"
        title="Swap A and B"
        className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-line bg-panel text-muted transition-colors hover:bg-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path
            d="M8 4v15M8 4 4.5 7.5M8 4l3.5 3.5M16 20V5M16 20l-3.5-3.5M16 20l3.5-3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
