import type { LatLon } from '../../../shared/geo/LatLon';
import { formatPoint } from '../../../shared/url/formatPoint';
import { longDate } from '../domain/eclipseFacts';
import type { PlaceEclipse, PlaceHistory } from '../domain/lunarEclipse';

interface Props {
  place: LatLon;
  /** Null while it is being worked out. */
  history: PlaceHistory | null;
  /** The moment of the eclipse that is on the map, to show which one in the list it is. */
  shown: number | null;
  onChoose: (eclipse: PlaceEclipse) => void;
  onClose: () => void;
}

const KIND: Record<PlaceEclipse['kind'], string> = {
  total: 'Total',
  annular: 'Annular',
  partial: 'Partial',
  penumbral: 'Penumbral',
};

const DAY = 24 * 3600 * 1000;

function Row({
  eclipse,
  shown,
  onChoose,
}: {
  eclipse: PlaceEclipse;
  shown: number | null;
  onChoose: Props['onChoose'];
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={shown !== null && Math.abs(shown - eclipse.ms) < 2 * DAY}
        className="flex w-full cursor-pointer flex-col gap-0.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-tint aria-pressed:bg-tint"
        onClick={() => onChoose(eclipse)}
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-medium tabular-nums">{longDate(eclipse.ms)}</span>
          <span className="text-xs font-semibold text-muted">
            {KIND[eclipse.kind]} {eclipse.type === 'solar' ? 'sun' : 'moon'}
          </span>
        </span>
        <span className="text-xs text-muted">{eclipse.detail}</span>
      </button>
    </li>
  );
}

/** The eclipses the chosen place has seen lately and will see next: choosing one shows it on the map. */
export function EclipseHere({ place, history, shown, onChoose, onClose }: Props) {
  // The most recent first.
  const past = history ? [...history.past].reverse() : [];
  return (
    <section aria-label="Eclipses at this place" className="flex flex-col gap-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight">Eclipses here</h2>
          <p className="text-xs text-muted tabular-nums">{formatPoint(place)}</p>
        </div>
        <button
          type="button"
          aria-label="Hide the eclipses at this place"
          className="flex size-9 cursor-pointer items-center justify-center rounded-lg border border-line hover:bg-tint"
          onClick={onClose}
        >
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="m5 5 10 10M15 5 5 15" />
          </svg>
        </button>
      </div>
      {history === null ? (
        <p role="status" className="text-muted">
          Looking up the eclipses here…
        </p>
      ) : (
        <>
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Next</h3>
            {history.next.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted">None in the years covered.</p>
            ) : (
              <ul aria-label="Next eclipses here">
                {history.next.map((eclipse) => (
                  <Row key={`${eclipse.type}${eclipse.ms}`} eclipse={eclipse} shown={shown} onChoose={onChoose} />
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Previous</h3>
            {past.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted">None in the years covered.</p>
            ) : (
              <ul aria-label="Previous eclipses here">
                {past.map((eclipse) => (
                  <Row key={`${eclipse.type}${eclipse.ms}`} eclipse={eclipse} shown={shown} onChoose={onChoose} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
