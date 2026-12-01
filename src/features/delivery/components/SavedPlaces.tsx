import { useState } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { NewPlace, SavedPlace } from '../../../shared/places/SavedPlace';

interface Props {
  /** The start and stops of the run, ready to be saved. */
  current: readonly NewPlace[];
  saved: readonly SavedPlace[];
  problem: string | null;
  onSave: (places: readonly NewPlace[]) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onAdd: (places: readonly { point: LatLon; name: string }[]) => void;
}

const BUTTON =
  'flex min-h-11 items-center justify-center rounded-lg border border-line px-3 text-sm font-semibold transition-colors hover:bg-tint';
const LINK = 'min-h-10 text-sm font-semibold text-accent underline underline-offset-4';

/** Places kept in this browser, to put into later runs. */
export function SavedPlaces({ current, saved, problem, onSave, onRemove, onClear, onAdd }: Props) {
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-label="Saved places" className="flex flex-col gap-2 border-t border-line pt-4">
      {current.length > 0 && (
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            onSave(current);
            setNote(`${current.length === 1 ? 'Place' : `${current.length} places`} saved in this browser.`);
          }}
        >
          Save {current.length === 1 ? 'this place' : `all ${current.length} places`}
        </button>
      )}
      {(problem || note) && (
        <p role="status" className={`text-xs ${problem ? 'text-route' : 'text-muted'}`}>
          {problem ?? note}
        </p>
      )}
      {saved.length > 0 && (
        <details className="group rounded-xl border border-line">
          <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-3 text-sm">
            <span className="font-semibold">Saved places</span>
            <span className="flex-1 text-muted tabular-nums">{saved.length}</span>
            <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
              ▾
            </span>
          </summary>
          <div className="border-t border-line p-2">
            <ul aria-label="Saved places" className="max-h-64 overflow-y-auto">
              {saved.map((place) => (
                <li key={place.id} className="flex items-center gap-2 text-sm">
                  <span className="line-clamp-2 min-w-0 flex-1 px-1 break-words">{place.name}</span>
                  <button
                    type="button"
                    className={LINK}
                    aria-label={`Add ${place.name}`}
                    onClick={() => onAdd([place])}
                  >
                    Add
                  </button>
                  <RemoveButton label={`Delete saved place ${place.name}`} onClick={() => onRemove(place.id)} />
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-2 border-t border-line px-1 pt-1">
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
            <p className="px-1 pt-1 text-xs text-muted">
              Kept in this browser only, and never put in the page address.
            </p>
          </div>
        </details>
      )}
    </section>
  );
}
