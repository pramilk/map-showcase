import { useState } from 'react';
import { formatClock } from '../domain/formatTime';
import type { RouteTimetable } from '../domain/routeTimetable';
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
  /** Seconds after midnight: departures from this time are shown first. */
  from: number;
  dayLabel: string;
  onClose: () => void;
}

/** Black or white, whichever reads better on a colour. */
function inkOn(color: string): string {
  const value = Number.parseInt(color.slice(1), 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111111' : '#ffffff';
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
export function RouteTimetableCard({ timetable, routes, route, onRoute, from, dayLabel, onClose }: Props) {
  const [direction, setDirection] = useState(0);
  const [page, setPage] = useState(0);
  const shown = timetable?.directions[Math.min(direction, (timetable?.directions.length ?? 1) - 1)];
  const color = timetable?.route.color || RIDE_FALLBACK;
  // The first trip leaving its first stop at or after the time; the window moves a few trips at a time.
  const firstAfter = shown ? shown.trips.findIndex((trip) => (trip[0] ?? 0) >= from) : -1;
  const start = Math.max(0, (firstAfter < 0 ? (shown?.trips.length ?? 0) : firstAfter) + page * SHOWN);
  const next = shown?.trips.slice(start, start + SHOWN) ?? [];
  const every = shown ? headway(shown.trips, from) : null;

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
                  onRoute(option.index);
                  setDirection(0);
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
      </header>

      {timetable === null && <p className="p-4 text-sm text-muted">This route does not run on this day.</p>}

      {shown && (
        <>
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
              {next.length > 0 ? `Departures from ${formatClock(next[0]?.[0] ?? 0)}` : 'No more departures today'}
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
          <ol className="min-h-0 flex-1 overflow-y-auto px-4 pt-2 pb-4">
            {shown.stops.map((stop, i) => (
              // A stop can come twice on a loop, so its place in the list is what tells the rows apart.
              // biome-ignore lint/suspicious/noArrayIndexKey: the list is in a fixed order and never reordered
              <li key={i} className="grid grid-cols-[1rem_1fr] gap-x-2.5">
                <span className="flex flex-col items-center" aria-hidden="true">
                  <span
                    className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 bg-panel"
                    style={{ borderColor: color }}
                  />
                  {i < shown.stops.length - 1 && <span className="w-0.5 grow" style={{ background: color }} />}
                </span>
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 pb-2.5">
                  <span className="min-w-0 text-sm">{stop.name}</span>
                  <span className="flex gap-2 text-xs font-semibold text-muted tabular-nums">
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
