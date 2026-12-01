import { useState } from 'react';
import { Dialog } from '../../../shared/components/Dialog';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { Geocoder } from '../../../shared/geocode/Geocoder';
import type { SuggestHint } from '../../../shared/geocode/geocodeApi';
import type { Suggester } from '../../../shared/geocode/Suggester';
import type { NewPlace, SavedPlace } from '../../../shared/places/SavedPlace';
import { formatPoint } from '../../../shared/url/formatPoint';
import { PasteStops } from './PasteStops';

interface Props {
  /** The start and stops of the run, ready to be saved. */
  current: readonly NewPlace[];
  saved: readonly SavedPlace[];
  problem: string | null;
  geocoder: Geocoder;
  suggester?: Suggester | undefined;
  getHint?: (() => SuggestHint) | undefined;
  onSave: (places: readonly NewPlace[]) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onAdd: (places: readonly { point: LatLon; name: string; priority?: boolean | undefined }[]) => void;
}

const BUTTON =
  'flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-line px-3 text-sm font-semibold transition-colors hover:bg-tint';
const LINK = 'min-h-10 cursor-pointer text-sm font-semibold text-accent underline underline-offset-4';

/** Places kept in this browser, in a window of their own: save this run's, or put saved ones into it. */
export function SavedPlaces(props: Props) {
  const { current, saved, problem, geocoder, suggester, getHint, onSave, onRemove, onClear, onAdd } = props;
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  return (
    <Dialog
      title="Saved places"
      buttonLabel="Saved places"
      buttonClass="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint"
      button={
        <>
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor">
            <path d="M5.5 3h9v14l-4.5-3.2L5.5 17z" strokeWidth="1.7" strokeLinejoin="round" />
          </svg>
          Saved
          {saved.length > 0 && <span className="text-muted tabular-nums">{saved.length}</span>}
        </>
      }
    >
      {current.length > 0 && (
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            onSave(current);
            setNote(`${current.length === 1 ? 'Place' : `${current.length} places`} saved in this browser.`);
          }}
        >
          Save {current.length === 1 ? 'this place' : `all ${current.length} places`} of this run
        </button>
      )}
      {(problem || note) && (
        <p role="status" className={`text-xs ${problem ? 'text-route' : 'text-muted'}`}>
          {problem ?? note}
        </p>
      )}
      {saved.length === 0 ? (
        <p className="text-sm text-muted">Nothing saved yet. Saved places can be added to any later run.</p>
      ) : (
        <>
          <ul aria-label="Saved places" className="max-h-64 overflow-y-auto border-y border-line">
            {saved.map((place) => (
              <li key={place.id} className="flex items-center gap-2 text-sm">
                <span className="line-clamp-2 min-w-0 flex-1 break-words">
                  {place.priority && (
                    <span className="mr-1 text-priority" title="Priority">
                      ⚑<span className="sr-only">Priority: </span>
                    </span>
                  )}
                  {place.name}
                </span>
                <button type="button" className={LINK} aria-label={`Add ${place.name}`} onClick={() => onAdd([place])}>
                  Add
                </button>
                <RemoveButton label={`Delete saved place ${place.name}`} onClick={() => onRemove(place.id)} />
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2">
            <button type="button" className={LINK} onClick={() => onAdd(saved)}>
              Add all to this run
            </button>
            <button
              type="button"
              className={`${LINK} ${confirming ? 'text-route' : ''}`}
              onBlur={() => setConfirming(false)}
              onClick={() => {
                if (!confirming) {
                  setConfirming(true);
                  return;
                }
                setConfirming(false);
                setNote('');
                onClear();
              }}
            >
              {confirming ? 'Press again to delete' : 'Delete all'}
            </button>
          </div>
        </>
      )}
      <div className="flex flex-col gap-1.5 border-t border-line pt-3">
        <h3 className="text-sm font-semibold">Save a new place</h3>
        <PasteStops
          disabled={false}
          geocoder={geocoder}
          suggester={suggester}
          getHint={getHint}
          label="Address or coordinates to save"
          action="Save place"
          onAdd={(places) => onSave(places.map(({ point, name }) => ({ point, name: name ?? formatPoint(point) })))}
        />
      </div>
      <p className="text-xs text-muted">Kept in this browser only, and never put in the page address.</p>
    </Dialog>
  );
}
