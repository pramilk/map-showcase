import { type ReactNode, useEffect, useRef, useState } from 'react';
import { formatClock } from '../domain/formatTime';
import type { Stop } from '../domain/journeys';
import { placeAlong, type RouteTimetable, stopIndex } from '../domain/routeTimetable';
import { inkOn } from './JourneyList';
import { VEHICLE_NAMES, VehicleIcon } from './TransitIcons';
import { RIDE_FALLBACK } from './transitOverlay';

/** Departures shown at each stop at a time. */
const SHOWN = 3;

interface Props {
  /** Undefined while it loads; null for a route with no trips on the day. */
  timetable: RouteTimetable | null | undefined;
  /** The routes that run where the line was clicked, to switch between, by name. */
  routes: readonly { index: number; name: string; color: string }[];
  route: number;
  onRoute: (route: number) => void;
  /** Which of the route's directions is shown, here and on the map. */
  direction: number;
  onDirection: (direction: number) => void;
  /** Seconds after midnight: departures from this time are shown first. */
  from: number;
  dayLabel: string;
  /** The stop that was clicked, when it was a stop: marked in the list, and its departures are the ones paged. */
  stop?: Stop | null;
  /** A stop of the list pointed at or focused, to mark on the map; null when none is. */
  onFocusStop?: (stop: Stop | null) => void;
  /** A word on the route's vehicles running now, under its figures. */
  live?: ReactNode;
  /** The route's vehicles running now this way, to show on the line of stops between the two they are between. */
  vehicles?: readonly { lat: number; lon: number; label: string; age: number }[];
  onClose: () => void;
}

/** The usual time between departures from the first stop in the hour around a time, in minutes. */
function headway(trips: readonly number[][], around: number): number | null {
  const near = trips.map((trip) => trip[0] ?? 0).filter((time) => Math.abs(time - around) <= 3600);
  if (near.length < 2) return null;
  const gaps = near.slice(1).map((time, i) => time - (near[i] ?? 0));
  gaps.sort((a, b) => a - b);
  return Math.round((gaps[Math.floor(gaps.length / 2)] ?? 0) / 60);
}

/** One route's timetable, beside the map: which way, how often, and the next departures from each stop. */
export function RouteTimetableCard({
  timetable,
  routes,
  route,
  onRoute,
  direction,
  onDirection: setDirection,
  from,
  dayLabel,
  stop = null,
  onFocusStop = () => {},
  live,
  vehicles = [],
  onClose,
}: Props) {
  const [page, setPage] = useState(0);
  const shown = timetable?.directions[Math.min(direction, (timetable?.directions.length ?? 1) - 1)];
  const color = timetable?.route.color || RIDE_FALLBACK;
  // The stop clicked, where this direction calls at it; otherwise times are counted from the first stop.
  const here = shown && stop ? stopIndex(shown, stop) : -1;
  const counted = Math.max(0, here);
  // The first trip leaving that stop at or after the time; the window moves a few trips at a time.
  const firstAfter = shown ? shown.trips.findIndex((trip) => (trip[counted] ?? 0) >= from) : -1;
  const start = Math.max(0, (firstAfter < 0 ? (shown?.trips.length ?? 0) : firstAfter) + page * SHOWN);
  const next = shown?.trips.slice(start, start + SHOWN) ?? [];
  const every = shown ? headway(shown.trips, from) : null;
  const kind = timetable?.route.vehicle ?? 'bus';
  const ink = timetable?.route.textColor || inkOn(color);
  // Each vehicle on the line of stops: after which stop, and how far on towards the next.
  const along = new Map<number, { share: number; label: string }[]>();
  for (const vehicle of shown ? vehicles : []) {
    const place = placeAlong(shown?.stops ?? [], vehicle.lat, vehicle.lon);
    if (place)
      along.set(place.after, [...(along.get(place.after) ?? []), { share: place.share, label: vehicle.label }]);
  }
  // The stop clicked is brought into view in the list, when the card opens and when it turns round. Only the list
  // scrolls, never the page around the map.
  const list = useRef<HTMLOListElement>(null);
  const marked = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const box = list.current;
    const row = marked.current;
    if (here < 0 || !box || !row) return;
    box.scrollTop = row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2;
  }, [here]);

  return (
    <section
      aria-label="Route timetable"
      className="pointer-events-auto flex max-h-full w-full flex-col overflow-hidden rounded-2xl bg-panel shadow-[0_1px_3px_rgb(15_35_25/0.12),0_12px_32px_rgb(15_35_25/0.16)]"
    >
      <header className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex items-start gap-3">
          {timetable ? (
            <span
              className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 font-display text-base font-bold"
              style={{ background: color, color: timetable.route.textColor || inkOn(color) }}
            >
              <VehicleIcon kind={timetable.route.vehicle} />
              {timetable.route.name}
            </span>
          ) : (
            <span className="h-8 w-16 animate-pulse rounded-lg bg-tint" />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base leading-tight font-bold text-balance">
              {timetable?.route.description ||
                (timetable ? VEHICLE_NAMES[timetable.route.vehicle] : 'Loading the timetable')}
            </h2>
            {timetable && (
              <p className="text-xs text-muted">
                {timetable.route.agency} · {dayLabel}
              </p>
            )}
            {stop && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold">
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                <span className="min-w-0">At {stop.name}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the timetable"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {routes.length > 1 && (
          <fieldset className="flex flex-wrap gap-1.5">
            <legend className="sr-only">Routes here</legend>
            {routes.map((option) => (
              <button
                key={option.index}
                type="button"
                aria-pressed={option.index === route}
                onClick={() => {
                  // The direction is chosen afresh for the new route, by whoever opened the card.
                  onRoute(option.index);
                  setPage(0);
                }}
                className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line px-2.5 text-xs font-semibold hover:bg-tint aria-pressed:border-transparent aria-pressed:bg-ink aria-pressed:text-panel"
              >
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: option.color }} />
                {option.name}
              </button>
            ))}
          </fieldset>
        )}

        {timetable && timetable.directions.length > 1 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="sr-only">Direction</legend>
            {timetable.directions.map((each, i) => (
              <button
                key={each.headsign || String(i)}
                type="button"
                aria-pressed={i === direction}
                onClick={() => {
                  setDirection(i);
                  setPage(0);
                }}
                className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-sm text-muted hover:bg-tint aria-pressed:bg-tint aria-pressed:font-semibold aria-pressed:text-ink"
              >
                <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M3 8h9M8.5 4.5 12 8l-3.5 3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
                To {each.headsign || 'the end of the line'}
              </button>
            ))}
          </fieldset>
        )}

        {shown && (
          <dl className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Every', every ? `${every} min` : '—'],
              ['First', formatClock(shown.trips[0]?.[0] ?? 0)],
              ['Last', formatClock(shown.trips.at(-1)?.[0] ?? 0)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-tint px-2 py-1.5">
                <dt className="text-[0.65rem] font-semibold tracking-[0.08em] text-muted uppercase">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {live}
      </header>

      {timetable === null && <p className="p-4 text-sm text-muted">This route does not run on this day.</p>}

      {shown && (
        <>
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
              {next.length > 0
                ? `${here >= 0 ? 'Here' : 'Departures'} from ${formatClock(next[0]?.[counted] ?? 0)}`
                : 'No more departures today'}
            </span>
            <span className="flex gap-1">
              {[
                ['Earlier departures', -1, 'm10 4-4 4 4 4'],
                ['Later departures', 1, 'm6 4 4 4-4 4'],
              ].map(([label, step, path]) => (
                <button
                  key={label as string}
                  type="button"
                  aria-label={label as string}
                  disabled={step === -1 ? start === 0 : start + SHOWN >= shown.trips.length}
                  onClick={() => setPage((now) => now + (step as number))}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-line hover:bg-tint disabled:cursor-default disabled:opacity-40"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
                    <path
                      d={path as string}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              ))}
            </span>
          </div>
          <ol
            ref={list}
            className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4"
            onMouseLeave={() => onFocusStop(null)}
          >
            {shown.stops.map((each, i) => (
              <li
                onMouseEnter={() => onFocusStop(each)}
                // A stop can come twice on a loop, so its place in the list is what tells the rows apart.
                // biome-ignore lint/suspicious/noArrayIndexKey: the list is in a fixed order and never reordered
                key={i}
                ref={i === here ? marked : undefined}
                aria-current={i === here ? 'location' : undefined}
                className="grid grid-cols-[1rem_1fr] gap-x-2.5"
              >
                <span className="relative flex flex-col items-center">
                  <span
                    aria-hidden="true"
                    className={`shrink-0 rounded-full border-2 ${i === here ? 'mt-1 size-3.5' : 'mt-1.5 size-2.5 bg-panel'}`}
                    style={{ borderColor: color, ...(i === here && { background: color }) }}
                  />
                  {i < shown.stops.length - 1 && (
                    <span aria-hidden="true" className="w-0.5 grow" style={{ background: color }} />
                  )}
                  {/* Each vehicle on its way from this stop to the next, as far along as it has got. */}
                  {along.get(i)?.map((vehicle) => (
                    <span
                      key={vehicle.label || vehicle.share}
                      title={vehicle.label ? `${VEHICLE_NAMES[kind]} ${vehicle.label}, now` : 'Now'}
                      className="absolute left-1/2 z-10 flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                      style={{ top: `calc(0.625rem + ${vehicle.share} * (100% - 0.625rem))` }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full opacity-40 motion-safe:animate-ping"
                        style={{ background: color }}
                      />
                      <span
                        className="relative flex size-5 items-center justify-center rounded-full ring-2 ring-panel"
                        style={{ background: color, color: ink }}
                      >
                        <VehicleIcon kind={kind} className="size-3" />
                        <span className="sr-only">
                          {VEHICLE_NAMES[kind]} on its way from here to the next stop, now
                        </span>
                      </span>
                    </span>
                  ))}
                </span>
                <div
                  className={`-mx-2 mb-0.5 flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 rounded-lg px-2 pt-1 pb-1.5 transition-colors ${i === here ? 'bg-tint' : 'hover:bg-tint/60'}`}
                >
                  <span className={`min-w-0 text-sm ${i === here ? 'font-semibold' : ''}`}>{each.name}</span>
                  <span
                    className={`flex gap-2 text-xs font-semibold tabular-nums ${i === here ? 'text-ink' : 'text-muted'}`}
                  >
                    {next.map((trip) => (
                      <span key={trip[0]}>{formatClock(trip[i] ?? 0).replace(' ', ' ')}</span>
                    ))}
                  </span>
                </div>
              </li>
            ))}
          </ol>
          {shown.variants > 0 && (
            <p className="border-t border-line px-4 py-2 text-xs text-muted">
              {shown.variants} more {shown.variants === 1 ? 'trip runs' : 'trips run'} only part of the way, or by
              another way.
            </p>
          )}
        </>
      )}
    </section>
  );
}
