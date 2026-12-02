import { useId } from 'react';
import type { LatLon } from '../../../shared/geo/LatLon';
import { formatPoint } from '../../../shared/url/formatPoint';
import { longDate } from '../domain/eclipseFacts';
import type { PlaceEclipse, PlaceHistory } from '../domain/lunarEclipse';

interface Props {
  place: LatLon;
  /** The town or city, such as "Auburn, WA", once it is known. */
  name: string | null;
  /** Null while it is being worked out. */
  history: PlaceHistory | null;
  /** The moment of the eclipse that is on the map, to show which one in the list it is. */
  shown: number | null;
  /** The present, in milliseconds, for saying how long ago or how far off each is. */
  now: number | null;
  onChoose: (eclipse: PlaceEclipse) => void;
  onClose: () => void;
}

const DAY = 24 * 3600 * 1000;

const KIND: Record<PlaceEclipse['kind'], string> = {
  total: 'Total',
  annular: 'Annular',
  partial: 'Partial',
  penumbral: 'Penumbral',
};

/** How strongly each kind is marked: a total eclipse is the one worth travelling for. */
const PILL: Record<PlaceEclipse['kind'], string> = {
  total: 'bg-ink text-panel',
  annular: 'bg-route/15 text-route',
  partial: 'bg-tint text-ink',
  penumbral: 'border border-line text-muted',
};

/** "in 8 months", "3 weeks ago": how far from now, in the largest unit that reads naturally. */
function relative(ms: number, now: number): string {
  const days = Math.round((ms - now) / DAY);
  const away = Math.abs(days);
  if (away < 1) return 'today';
  const span =
    away < 14
      ? `${away} days`
      : away < 60
        ? `${Math.round(away / 7)} weeks`
        : away < 700
          ? `${Math.round(away / 30.44)} months`
          : `${Math.round((away / 365.25) * 10) / 10} years`;
  return days > 0 ? `in ${span}` : `${span} ago`;
}

/**
 * A small picture of the eclipse itself: for the sun, a gold disc with the moon over it (all of it for a total eclipse,
 * the middle for an annular one, a bite for a partial one); for the moon, a pale disc with the Earth's shadow on it.
 */
export function Glyph({ type, kind }: Pick<PlaceEclipse, 'type' | 'kind'>) {
  const clip = useId();
  const solar = type === 'solar';
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
      <defs>
        <clipPath id={clip}>
          <circle cx="16" cy="16" r="10" />
        </clipPath>
      </defs>
      {solar && (
        <g stroke="#f08c00" strokeWidth="1.6" strokeLinecap="round">
          <path d="M16 1.5v3M16 27.5v3M1.5 16h3M27.5 16h3M5.8 5.8l2.1 2.1M24.1 24.1l2.1 2.1M5.8 26.2l2.1-2.1M24.1 7.9l2.1-2.1" />
        </g>
      )}
      <circle
        cx="16"
        cy="16"
        r="10"
        fill={solar ? '#ffc21a' : '#ecebdd'}
        stroke={solar ? '#f08c00' : '#9aa0b4'}
        strokeWidth="1.4"
      />
      <g clipPath={`url(#${clip})`}>
        {solar ? (
          kind === 'total' ? (
            // All of the sun covered, with a hair of light round the moon, as the corona looks.
            <circle cx="16" cy="16" r="9" fill="#1a2238" />
          ) : kind === 'annular' ? (
            <circle cx="16" cy="16" r="7" fill="#1a2238" />
          ) : (
            <circle cx="22" cy="12" r="9" fill="#1a2238" />
          )
        ) : kind === 'total' ? (
          <circle cx="16" cy="16" r="10" fill="#8a3d2c" />
        ) : kind === 'partial' ? (
          <circle cx="23" cy="16" r="9.5" fill="#5b6280" />
        ) : (
          <circle cx="16" cy="16" r="10" fill="#6f7792" fillOpacity="0.28" />
        )}
      </g>
    </svg>
  );
}

export function Pill({ kind }: { kind: PlaceEclipse['kind'] }) {
  return <span className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ${PILL[kind]}`}>{KIND[kind]}</span>;
}

function Row({
  eclipse,
  shown,
  now,
  onChoose,
}: {
  eclipse: PlaceEclipse;
  shown: number | null;
  now: number | null;
  onChoose: Props['onChoose'];
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={shown !== null && Math.abs(shown - eclipse.ms) < 2 * DAY}
        className="grid w-full cursor-pointer grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-tint aria-pressed:bg-tint aria-pressed:ring-1 aria-pressed:ring-line"
        onClick={() => onChoose(eclipse)}
      >
        <Glyph type={eclipse.type} kind={eclipse.kind} />
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <span className="text-sm font-semibold tabular-nums">{longDate(eclipse.ms)}</span>
            {now !== null && <span className="text-xs text-muted">{relative(eclipse.ms, now)}</span>}
          </span>
          <span className="block truncate text-xs text-muted">
            {eclipse.type === 'solar' ? 'Sun' : 'Moon'} · {eclipse.detail}
          </span>
        </span>
        <Pill kind={eclipse.kind} />
      </button>
    </li>
  );
}

function Group({
  title,
  label,
  items,
  shown,
  now,
  onChoose,
}: {
  title: string;
  label: string;
  items: readonly PlaceEclipse[];
  shown: number | null;
  now: number | null;
  onChoose: Props['onChoose'];
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <h3 className="px-2 text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">{title}</h3>
      <ul aria-label={label}>
        {items.map((eclipse) => (
          <Row key={`${eclipse.type}${eclipse.ms}`} eclipse={eclipse} shown={shown} now={now} onChoose={onChoose} />
        ))}
      </ul>
    </div>
  );
}

/** The eclipses the chosen place has seen lately and will see next: choosing one shows it on the map. */
export function EclipseHere({ place, name, history, shown, now, onChoose, onClose }: Props) {
  const [soonest, ...later] = history?.next ?? [];
  // The most recent first.
  const past = history ? [...history.past].reverse() : [];
  return (
    <section aria-label="Eclipses at this place" className="flex flex-col gap-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">Eclipses</p>
          <h2 className="font-display text-xl leading-tight font-bold tracking-tight break-words">
            {name ?? 'At this place'}
          </h2>
          <p className="text-xs text-muted tabular-nums">{formatPoint(place)}</p>
        </div>
        <button
          type="button"
          aria-label="Hide the eclipses at this place"
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line hover:bg-tint"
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
          {soonest ? (
            <button
              type="button"
              aria-label={`Next eclipse here: ${longDate(soonest.ms)}`}
              aria-pressed={shown !== null && Math.abs(shown - soonest.ms) < 2 * DAY}
              className="flex w-full cursor-pointer flex-col gap-2 rounded-2xl bg-tint p-3.5 text-left transition-shadow hover:shadow-md aria-pressed:ring-2 aria-pressed:ring-accent"
              onClick={() => onChoose(soonest)}
            >
              <span className="text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">Next here</span>
              <span className="flex items-center gap-3">
                <Glyph type={soonest.type} kind={soonest.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-tight font-bold tabular-nums">
                    {longDate(soonest.ms)}
                  </span>
                  {now !== null && <span className="block text-xs text-muted">{relative(soonest.ms, now)}</span>}
                </span>
                <Pill kind={soonest.kind} />
              </span>
              <span className="text-xs text-muted">
                {soonest.type === 'solar' ? 'Eclipse of the sun' : 'Eclipse of the moon'} · {soonest.detail}
              </span>
            </button>
          ) : (
            <p className="rounded-xl bg-tint px-3 py-2 text-muted">No eclipses in the years covered.</p>
          )}
          <Group
            title="After that"
            label="Next eclipses here"
            items={later}
            shown={shown}
            now={now}
            onChoose={onChoose}
          />
          <Group
            title="Seen lately"
            label="Previous eclipses here"
            items={past}
            shown={shown}
            now={now}
            onChoose={onChoose}
          />
        </>
      )}
    </section>
  );
}
