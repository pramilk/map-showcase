import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { moonAt } from '../../../shared/astro/moon';
import { dayBounds, subsolarPoint } from '../../../shared/astro/solar';
import { Workspace } from '../../../shared/components/Workspace';
import { guessZone } from '../../../shared/gazetteer/cities';
import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { WORLD_CAMERA } from '../../../shared/map/worldCamera';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { nightShading } from '../domain/nightShading';
import { clockTime, dateIn, sunFacts, zoneLabel } from '../domain/sunFacts';
import {
  decodeSunView,
  EMPTY_SUN,
  encodeSunView,
  isDate,
  MINUTES_PER_DAY,
  type SunViewState,
} from '../domain/sunViewState';
import { SunChart } from './SunChart';
import { SUN_PIN_LAYER_ID, sunOverlay } from './sunOverlay';

const MINUTE = 60_000;
const CLOCK_MS = 30_000;
const PLAY_TICK_MS = 120;
const PLAY_STEP = 10;

const BUTTON = 'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint';

export function SunWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<SunViewState>(EMPTY_SUN, decodeSunView, encodeSunView);
  const { from, when, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  /** The present, which the page cannot know until it is running in the visitor's browser. */
  const [clock, setClock] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setClock(Date.now());
    const timer = setInterval(() => setClock(Date.now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);

  const zone = useMemo(() => (from ? guessZone(from) : 'UTC'), [from]);
  const date = when?.date ?? (clock === null ? null : dateIn(clock, zone));
  const bounds = useMemo(() => (date ? dayBounds(date, zone) : null), [date, zone]);
  const instant =
    when && bounds ? Math.min(bounds.end - MINUTE, bounds.start + when.minutes * MINUTE) : (clock ?? null);
  const minutes = bounds && instant !== null ? Math.round((instant - bounds.start) / MINUTE) : 0;

  const update = useCallback(
    (change: Partial<SunViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  const place = useCallback((point: LatLon) => update({ from: point }), [update]);
  const choose = (next: { date?: string; minutes?: number }) => {
    if (!date) return;
    update({ when: { date, minutes, ...next } });
  };

  useMapInteraction(surface, {
    camera,
    points: [],
    dragLayerId: SUN_PIN_LAYER_ID,
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: place,
    onDrag: useCallback((_pin, point) => place(point), [place]),
  });

  useEffect(() => {
    if (instant === null) return;
    const moon = moonAt(instant);
    surface?.setOverlay(
      sunOverlay(nightShading(instant), subsolarPoint(instant), moon.sublunar, moon.phaseAngle, from),
    );
  }, [surface, instant, from]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setState((current) => {
        if (!current.when) return current;
        const next = (Math.floor(current.when.minutes / PLAY_STEP) + 1) * PLAY_STEP;
        return { ...current, when: { ...current.when, minutes: next % MINUTES_PER_DAY } };
      });
    }, PLAY_TICK_MS);
    return () => clearInterval(timer);
  }, [playing, setState]);

  const facts = useMemo(
    () => (from && bounds && instant !== null ? sunFacts(instant, bounds, from, zone) : null),
    [from, bounds, instant, zone],
  );

  return (
    <Workspace
      panel={
        <>
          <div data-started={from !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <strong className="font-display text-2xl font-bold tracking-tight tabular-nums">
                  {instant === null ? '--:--' : clockTime(instant, zone)}
                </strong>
                <span className="text-right text-xs text-muted">
                  {instant === null ? '' : zoneLabel(zone, instant)}
                </span>
              </div>
              <input
                type="range"
                className="h-8 w-full accent-accent"
                aria-label="Time of day"
                min={0}
                max={MINUTES_PER_DAY - 1}
                step={5}
                value={minutes}
                onChange={(event) => choose({ minutes: Number(event.target.value) })}
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  aria-label="Date"
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 text-sm"
                  value={date ?? ''}
                  onChange={(event) => {
                    if (isDate(event.target.value)) choose({ date: event.target.value });
                  }}
                />
                <button
                  type="button"
                  className={BUTTON}
                  aria-pressed={playing}
                  onClick={() => {
                    if (!playing) choose({});
                    setPlaying(!playing);
                  }}
                >
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  className={BUTTON}
                  disabled={!when}
                  onClick={() => {
                    setPlaying(false);
                    update({ when: null });
                  }}
                >
                  Now
                </button>
              </div>
              <p className="flex flex-wrap gap-x-3 text-xs text-muted">
                <span>
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="mr-1 inline size-4 align-text-bottom">
                    <g stroke="#f08c00" strokeWidth="1.6" strokeLinecap="round">
                      <path d="M10 1.5v2.4M10 16.1v2.4M1.5 10h2.4M16.1 10h2.4M4 4l1.7 1.7M14.3 14.3 16 16M4 16l1.7-1.7M14.3 5.7 16 4" />
                    </g>
                    <circle cx="10" cy="10" r="4.2" fill="#ffc21a" stroke="#f08c00" strokeWidth="1.4" />
                  </svg>
                  Sun overhead
                </span>
                <span>
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="mr-1 inline size-4 align-text-bottom">
                    <circle cx="10" cy="10" r="7" fill="#434b6a" stroke="#2d3454" strokeWidth="1.2" />
                    <path d="M10 3a7 7 0 0 1 0 14 4.6 7 0 0 0 0-14z" fill="#f1efe2" />
                  </svg>
                  Moon overhead
                </span>
                <span>Shading: twilight, then night</span>
              </p>
            </div>
            <PlaceSearch
              onPlace={(found) => {
                place(found);
                surface?.showAll([found]);
              }}
            />
            {!from && <p className="text-sm text-muted">Or click the map for sunrise, sunset and the moon there.</p>}
            {facts && from && bounds && instant !== null && (
              <>
                <p role="status" className="rounded-xl bg-tint px-4 py-3 font-display text-lg font-bold">
                  {facts.now}
                </p>
                <SunChart bounds={bounds} place={from} instant={instant} />
                <dl className="text-sm">
                  {facts.rows.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 border-b border-line py-2 last:border-b-0">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-right font-medium tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <button
                  type="button"
                  className="min-h-11 self-end text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                  onClick={() => update({ from: null })}
                >
                  Clear the place
                </button>
              </>
            )}
          </div>
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap={basemap}
            onBasemapChange={(next) => update({ basemap: next })}
            scaleUnit={DISTANCE_UNITS[unit].scale}
            camera={camera ?? WORLD_CAMERA}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
