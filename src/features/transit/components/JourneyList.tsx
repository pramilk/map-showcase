import { Fragment, useState } from 'react';
import { FARE_CATEGORIES, FARE_CATEGORY_NAMES, type FareTable, formatFare } from '../domain/fares';
import { formatClock, formatDuration } from '../domain/formatTime';
import type { Journey, Leg, RideLeg } from '../domain/journeys';
import { VEHICLE_NAMES, VehicleIcon, WalkIcon } from './TransitIcons';
import { RIDE_FALLBACK } from './transitOverlay';

/** Black or white, whichever reads better on a colour. */
export function inkOn(color: string): string {
  const value = Number.parseInt(color.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff';
}

/** A line's name in its own colours, as on the vehicle and the stop sign. */
export function RouteBadge({ leg }: { leg: RideLeg }) {
  const background = leg.color || RIDE_FALLBACK;
  return (
    <span
      className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs leading-none font-bold whitespace-nowrap"
      style={{ background, color: leg.textColor || inkOn(background) }}
    >
      <VehicleIcon kind={leg.vehicle} className="size-3.5" />
      {leg.route}
    </span>
  );
}

/** "14 in 6 min", from the time the vehicle is due: the timetable's, or the agency's where it says it is late. */
export function boardingIn(seconds: number, route: string): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  return minutes === 0 ? `${route} is leaving now` : `${route} in ${minutes} min`;
}

/** A bus later than this, by the agency's own prediction, is flagged on its trip; less is within what a timetable means. */
export const LATE_BADGE_SECONDS = 120;

/** How late the ride is, when live data says it is late enough to flag; else null. */
export function lateBy(ride: RideLeg | undefined): number | null {
  const late = ride?.live?.late;
  return late !== undefined && late >= LATE_BADGE_SECONDS ? late : null;
}

export const minutesLate = (seconds: number) => `${Math.round(seconds / 60)} min`;

const walkMinutes = (leg: Leg) => Math.max(1, Math.round((leg.arrive - leg.depart) / 60));
const rides = (journey: Journey) => journey.legs.filter((leg): leg is RideLeg => leg.kind === 'ride');

/** The legs as a row: walk minutes, then each line, with chevrons between. */
export function LegChips({ journey }: { journey: Journey }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      {journey.legs.map((leg, i) => (
        <Fragment key={`${leg.kind}-${leg.depart}-${leg.arrive}`}>
          {i > 0 && (
            <svg viewBox="0 0 8 12" className="h-2.5 w-1.5 shrink-0 text-muted" aria-hidden="true">
              <path d="m2 2 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          )}
          {leg.kind === 'ride' ? (
            <RouteBadge leg={leg} />
          ) : (
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-muted tabular-nums">
              <WalkIcon className="size-3.5" />
              {walkMinutes(leg)}
            </span>
          )}
        </Fragment>
      ))}
    </span>
  );
}

type FareInfo = Pick<FareTable, 'currency' | 'transferMinutes'>;

/** What the trip costs for each kind of rider, and what the figure leaves out. */
function FareBreakdown({ journey, fares }: { journey: Journey; fares: FareInfo }) {
  const fare = journey.fare;
  if (!fare) return null;
  return (
    <section className="mt-1 flex flex-col gap-2 rounded-xl bg-panel p-3" aria-label="Fare estimate">
      <h3 className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Fare estimate</h3>
      <dl className="grid grid-cols-3 gap-2">
        {FARE_CATEGORIES.map((category) => (
          <div key={category} className="flex flex-col">
            <dt className="text-xs text-muted">{FARE_CATEGORY_NAMES[category]}</dt>
            <dd className="font-display text-base font-bold tabular-nums">
              {formatFare(fare.amounts[category], fares.currency)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">
        Paying with an ORCA card. A transfer within {fares.transferMinutes / 60} hours is credited.{' '}
        {fare.complete ? '' : 'Some of these rides are not priced in the feeds, so the fare may be more. '}
        It leaves out passes, daily caps and cash surcharges.
      </p>
    </section>
  );
}

/** Step by step: where to walk, which line to board towards where, and where to get off. */
function Steps({ journey, fares }: { journey: Journey; fares?: FareInfo | undefined }) {
  return (
    <>
      {fares && <FareBreakdown journey={journey} fares={fares} />}
      <ol className="mt-3 flex flex-col border-t border-line pt-3">
        {journey.legs.map((leg) => {
          const color = leg.kind === 'ride' ? leg.color || RIDE_FALLBACK : 'var(--color-muted)';
          return (
            <li
              key={`${leg.kind}-${leg.depart}-${leg.arrive}`}
              className="grid grid-cols-[3.75rem_1.25rem_1fr] gap-x-2"
            >
              <span className="pt-0.5 text-xs font-semibold text-muted tabular-nums">{formatClock(leg.depart)}</span>
              <span className="flex flex-col items-center" aria-hidden="true">
                <span
                  className="mt-1 size-2.5 shrink-0 rounded-full border-2 bg-panel"
                  style={{ borderColor: color }}
                />
                <span
                  className={`my-0.5 w-0.5 grow ${leg.kind === 'walk' ? 'border-l-2 border-dotted' : ''}`}
                  style={leg.kind === 'walk' ? { borderColor: color } : { background: color }}
                />
              </span>
              <div className="min-w-0 pb-3 text-sm">
                {leg.kind === 'ride' ? (
                  <>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <RouteBadge leg={leg} />
                      <span className="font-semibold">{leg.from.name}</span>
                    </p>
                    <p className="mt-1 text-muted">
                      {VEHICLE_NAMES[leg.vehicle]} towards {leg.headsign || leg.description || leg.to.name}
                    </p>
                    <p className="text-muted">
                      {formatDuration(leg.arrive - leg.depart)} · get off at{' '}
                      <span className="font-medium text-ink">{leg.to.name}</span>, {formatClock(leg.arrive)}
                    </p>
                    <details className="group mt-1">
                      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 rounded-md text-xs font-semibold text-accent hover:underline [&::-webkit-details-marker]:hidden">
                        <svg
                          viewBox="0 0 16 16"
                          className="size-3 transition-transform group-open:rotate-90"
                          aria-hidden="true"
                        >
                          <path
                            d="m6 4 4 4-4 4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                        {leg.stops} {leg.stops === 1 ? 'stop' : 'stops'}
                      </summary>
                      <ol
                        className="mt-1 flex flex-col gap-0.5 border-l-2 pl-3 text-xs text-muted"
                        style={{ borderColor: leg.color || RIDE_FALLBACK }}
                      >
                        {leg.between.map((stop) => (
                          <li key={`${stop.name}-${stop.lat}-${stop.lon}`}>{stop.name}</li>
                        ))}
                        <li className="font-medium text-ink">{leg.to.name}</li>
                      </ol>
                    </details>
                  </>
                ) : (
                  <p className="flex items-center gap-1.5 pt-px text-muted">
                    <WalkIcon />
                    Walk {formatDuration(leg.arrive - leg.depart)}
                    {leg.to ? ` to ${leg.to.name}` : ' to B'}
                  </p>
                )}
              </div>
            </li>
          );
        })}
        <li className="grid grid-cols-[3.75rem_1.25rem_1fr] gap-x-2">
          <span className="text-xs font-semibold tabular-nums">{formatClock(journey.arrive)}</span>
          <span className="flex justify-center" aria-hidden="true">
            <span className="mt-0.5 size-2.5 rounded-full bg-ink" />
          </span>
          <span className="text-sm font-semibold">Arrive</span>
        </li>
      </ol>
    </>
  );
}

interface Props {
  journeys: readonly Journey[];
  chosen: number;
  onChoose: (index: number) => void;
  /** Where the region's fares are known: the trips are priced. */
  fares?: FareInfo | undefined;
  /** Seconds after midnight now, when the trips are for leaving now: each says how long until it goes. */
  nowSeconds?: number | undefined;
}

/** The options, soonest first; the chosen one opens to its steps and is drawn on the map. */
export function JourneyList({ journeys, chosen, onChoose, fares, nowSeconds }: Props) {
  // Pressing the chosen option again folds its steps away; it stays chosen and drawn on the map.
  const [foldedIndex, setFoldedIndex] = useState<number | null>(null);
  const folded = foldedIndex === chosen;
  const choose = (index: number) => {
    if (index === chosen) setFoldedIndex(folded ? null : index);
    else onChoose(index);
  };
  return (
    <ul className="flex flex-col gap-2" aria-label="Ways to go">
      {journeys.map((journey, index) => {
        const selected = index === chosen;
        const lines = rides(journey);
        const changes = Math.max(0, lines.length - 1);
        const late = lateBy(lines[0]);
        return (
          <li
            key={`${journey.depart}-${journey.arrive}-${rides(journey)
              .map((leg) => leg.route)
              .join()}`}
          >
            <div
              className={`rounded-2xl border p-3.5 transition-shadow ${selected ? 'border-transparent bg-tint ring-2 ring-accent' : 'border-line hover:shadow-md'}`}
            >
              <button
                type="button"
                aria-pressed={selected}
                aria-label={`Leave ${formatClock(journey.depart)}, arrive ${formatClock(journey.arrive)}, ${formatDuration(journey.arrive - journey.depart)}, ${lines.length === 0 ? 'walking' : `${changes} ${changes === 1 ? 'change' : 'changes'}`}`}
                className="flex w-full cursor-pointer flex-col gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                aria-expanded={selected ? !folded : undefined}
                onClick={() => choose(index)}
              >
                <span className="flex w-full items-baseline justify-between gap-3">
                  <span className="font-display text-lg font-bold tracking-tight tabular-nums">
                    {formatClock(journey.depart)} – {formatClock(journey.arrive)}
                  </span>
                  <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
                    {formatDuration(journey.arrive - journey.depart)}
                  </span>
                </span>
                <LegChips journey={journey} />
                <span className="flex w-full items-baseline justify-between gap-3 border-t border-line/70 pt-2 text-xs text-muted">
                  <span>
                    {lines.length === 0
                      ? 'Walk'
                      : changes === 0
                        ? 'Direct'
                        : `${changes} ${changes === 1 ? 'change' : 'changes'}`}
                    {nowSeconds !== undefined && lines[0] && (
                      <>
                        {' · '}
                        <span className="font-semibold text-accent">
                          {boardingIn(lines[0].depart + (lines[0].live?.late ?? 0) - nowSeconds, lines[0].route)}
                        </span>
                      </>
                    )}
                    {late !== null && (
                      <>
                        {' · '}
                        <span className="rounded-full border border-route px-1.5 py-0.5 font-semibold text-route">
                          {minutesLate(late)} late
                        </span>
                      </>
                    )}
                  </span>
                  {fares && journey.fare && lines.length > 0 && (
                    <span className="text-sm font-bold text-ink tabular-nums">
                      {journey.fare.complete ? 'From ' : ''}
                      {formatFare(journey.fare.amounts.adult, fares.currency)}
                    </span>
                  )}
                </span>
              </button>
              {selected && !folded && <Steps journey={journey} fares={fares} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
