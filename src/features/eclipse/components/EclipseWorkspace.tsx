import type { Feature } from 'geojson';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { moonAt } from '../../../shared/astro/moon';
import { subsolarPoint } from '../../../shared/astro/solar';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import { guessZone } from '../../../shared/gazetteer/cities';
import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import type { LatLon } from '../../../shared/geo/LatLon';
import type { Reverser } from '../../../shared/geocode/Reverser';
import { siteReverser } from '../../../shared/geocode/siteReverser';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { WORLD_CAMERA } from '../../../shared/map/worldCamera';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { formatPoint } from '../../../shared/url/formatPoint';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { type Eclipse, listEclipses } from '../domain/eclipse';
import { KIND_LABEL, longDate, lunarFacts, solarFacts } from '../domain/eclipseFacts';
import {
  decodeEclipseView,
  type EclipseViewState,
  EMPTY_ECLIPSE,
  encodeEclipseView,
  FIRST_YEAR,
  LAST_YEAR,
  yearOf,
} from '../domain/eclipseViewState';
import {
  eclipsesAt,
  type LunarEclipse,
  listLunarEclipses,
  type PlaceEclipse,
  type PlaceHistory,
} from '../domain/lunarEclipse';
import { momentLabel } from '../domain/momentLabel';
import { eclipseIdAt } from '../domain/placeEclipses';
import { browserEclipseShapes, type ShapeMaker } from '../services/browserEclipseShapes';
import type { ShapeJob } from '../services/eclipseMessages';
import { EclipseHere, Glyph, Pill } from './EclipseHere';
import { ECLIPSE_PIN_LAYER_ID, eclipseOverlay } from './eclipseOverlay';
import { ShadowPlayer } from './ShadowPlayer';
import { SunDisc } from './SunDisc';

const SPAN_YEARS = 10;
const MINUTE = 60_000;
/** How far either side of the greatest eclipse a solar eclipse is watched, in minutes. */
const SOLAR_RANGE = 180;
/** Minutes the watched time moves at each step of playing, and the least wait between steps. */
const PLAY_STEP = 5;
const PLAY_PAUSE_MS = 90;
/** The eclipses listed for a place: lately seen, and next. */
const PAST_SHOWN = 3;
const NEXT_SHOWN = 5;
const DECADE_ARROW =
  'flex size-11 cursor-pointer items-center justify-center rounded-xl text-2xl leading-none text-ink hover:bg-panel hover:shadow-sm disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none';

const dayAndMonth = (ms: number) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(ms);
const weekday = (ms: number) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(ms);

/** The eclipses grouped by the year of their greatest moment, in order. */
function yearsOf<T extends { peak: number }>(eclipses: readonly T[]): [number, T[]][] {
  const years = new Map<number, T[]>();
  for (const eclipse of eclipses) {
    const year = new Date(eclipse.peak).getUTCFullYear();
    years.set(year, [...(years.get(year) ?? []), eclipse]);
  }
  return [...years];
}

const decadeOf = (year: number) => Math.floor(year / SPAN_YEARS) * SPAN_YEARS;

interface Props {
  children: ReactNode;
  shapes?: ShapeMaker;
  /** Names the town or city of a place. */
  reverser?: Reverser;
}

export function EclipseWorkspace({
  children,
  shapes: makeShapes = browserEclipseShapes,
  reverser = siteReverser,
}: Props) {
  const { state, setState, ready } = useFragmentState<EclipseViewState>(
    EMPTY_ECLIPSE,
    decodeEclipseView,
    encodeEclipseView,
  );
  const { type, id, from, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  /** The present, which the page cannot know until it runs in the visitor's browser. */
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  /** The first year of the ten listed; null follows the chosen eclipse. */
  const [browsed, setBrowsed] = useState<number | null>(null);
  const decade = browsed ?? decadeOf((id && yearOf(id)) || (now === null ? 2026 : new Date(now).getUTCFullYear()));
  const listed: readonly (Eclipse | LunarEclipse)[] = useMemo(() => {
    const [first, last] = [Math.max(FIRST_YEAR, decade), Math.min(LAST_YEAR, decade + SPAN_YEARS - 1)];
    return type === 'solar' ? listEclipses(first, last) : listLunarEclipses(first, last);
  }, [type, decade]);

  /** The next eclipse to come, among those listed, which the list marks. */
  const upcoming = useMemo(
    () => (now === null ? undefined : listed.find((eclipse) => eclipse.peak > now)),
    [listed, now],
  );

  // The eclipse of the address, else the next to come.
  const chosen = useMemo(() => {
    if (id) {
      const year = yearOf(id) as number;
      const that = type === 'solar' ? listEclipses(year, year) : listLunarEclipses(year, year);
      const found = that.find((eclipse) => eclipse.id === id);
      if (found) return found;
    }
    return now === null ? undefined : listed.find((eclipse) => eclipse.peak > now);
  }, [id, type, listed, now]);

  const [drawn, setDrawn] = useState<{ key: string; features: Feature[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const key = chosen ? `${type} ${chosen.id}` : '';

  // Watching the eclipse go by: minutes from the greatest eclipse, or null for the whole eclipse at once.
  const [offset, setOffset] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [shadow, setShadow] = useState<{ key: string; features: Feature[] } | null>(null);
  const range =
    type === 'lunar' && chosen
      ? Math.ceil(((chosen as LunarEclipse).penumbral.end - chosen.peak) / MINUTE)
      : SOLAR_RANGE;
  const instant = chosen && offset !== null ? chosen.peak + offset * MINUTE : null;
  const shadowKey = instant === null ? '' : `${key} ${instant}`;
  const shadowShown = shadow?.key === shadowKey && shadowKey !== '' ? shadow.features : null;

  // A different eclipse starts again from the whole of it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says which eclipse
  useEffect(() => {
    setOffset(null);
    setPlaying(false);
    setShadow(null);
  }, [key]);

  // The shadow of the moment being watched, asked for as the time moves; an answer that is overtaken is dropped.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says which eclipse and moment
  useEffect(() => {
    if (instant === null) return;
    const controller = new AbortController();
    makeShapes({ type: 'shadow', of: type, ms: instant }, controller.signal).then(
      (features) => setShadow({ key: shadowKey, features }),
      () => undefined,
    );
    return () => controller.abort();
  }, [shadowKey, makeShapes]);

  // Playing steps the time on, once the shadow of the moment before is drawn, so that it never runs ahead of the work.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `shadowShown` stands for the shadow being ready
  useEffect(() => {
    if (!playing || !chosen) return;
    if (offset === null) {
      setOffset(-range);
      return;
    }
    if (!shadowShown) return;
    const timer = setTimeout(
      () =>
        setOffset((current) =>
          (current ?? -range) >= range ? -range : Math.min(range, (current ?? -range) + PLAY_STEP),
        ),
      PLAY_PAUSE_MS,
    );
    return () => clearTimeout(timer);
  }, [playing, offset, shadowShown !== null, range, key]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says which eclipse, as the object is made anew
  useEffect(() => {
    if (!chosen) return;
    const controller = new AbortController();
    setProblem(null);
    const job = { type, eclipse: chosen } as ShapeJob;
    makeShapes(job, controller.signal).then(
      (features) => setDrawn({ key, features }),
      (error: unknown) => {
        if (!controller.signal.aborted) setProblem(error instanceof Error ? error.message : String(error));
      },
    );
    return () => controller.abort();
  }, [key, makeShapes]);

  const update = useCallback(
    (change: Partial<EclipseViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  const place = useCallback((point: LatLon) => update({ from: point }), [update]);

  useMapInteraction(surface, {
    camera,
    points: [],
    dragLayerId: ECLIPSE_PIN_LAYER_ID,
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: place,
    onDrag: useCallback((_pin, point) => place(point), [place]),
  });

  const features = drawn?.key === key ? drawn.features : undefined;
  // The sun and the moon as they are at the greatest eclipse, which is the moment the map shows.
  const shownAt = instant ?? chosen?.peak ?? null;
  const bodies = useMemo(() => {
    if (shownAt === null) return null;
    const moon = moonAt(shownAt);
    return { sun: subsolarPoint(shownAt), moon: moon.sublunar, moonPhase: moon.phaseAngle };
  }, [shownAt]);
  // While the next moment's shadow is being worked out, the last one stays: going back to the whole eclipse for an
  // instant between each step would make the map flicker.
  const shadowOnMap = offset === null ? null : (shadow?.features ?? null);
  useEffect(() => {
    surface?.setOverlay(eclipseOverlay(features ?? [], from, bodies, shadowOnMap));
  }, [surface, features, from, bodies, shadowOnMap]);

  // The eclipses this place has seen and will see, worked out once the place settles.
  const [history, setHistory] = useState<{ place: string; value: PlaceHistory } | null>(null);
  const [hereOpen, setHereOpen] = useState(true);
  // The town or city of the place: what was chosen by name, else looked up once the place settles.
  const [named, setNamed] = useState<{ key: string; name: string } | null>(null);
  const placeKey = from ? `${from.lat},${from.lon}` : '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says which place
  useEffect(() => {
    if (!from || now === null) return;
    const timer = setTimeout(
      () =>
        setHistory({
          place: placeKey,
          value: eclipsesAt(from, now, {
            past: PAST_SHOWN,
            next: NEXT_SHOWN,
            fromYear: FIRST_YEAR,
            untilYear: LAST_YEAR,
          }),
        }),
      250,
    );
    return () => clearTimeout(timer);
  }, [placeKey, now]);
  const placeHistory = history?.place === placeKey ? history.value : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says which place
  useEffect(() => {
    if (!from || named?.key === placeKey) return;
    let current = true;
    const timer = setTimeout(
      () => void reverser.placeAt(from).then((name) => current && name && setNamed({ key: placeKey, name })),
      400,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [placeKey, reverser]);
  const placeName = named?.key === placeKey ? named.name : null;
  /** Times are told where the chosen place is, or where the visitor is when there is none. */
  const zone = from ? guessZone(from) : undefined;
  // A new place shows its eclipses again, even if the last was hidden.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new place is the reason
  useEffect(() => setHereOpen(true), [placeKey]);
  const choose = (eclipse: PlaceEclipse) => {
    const found = eclipseIdAt(eclipse.type, eclipse.ms);
    if (found) update({ type: eclipse.type, id: found });
  };
  const hereList = from && hereOpen && (
    <EclipseHere
      place={from}
      name={placeName}
      now={now}
      history={placeHistory}
      shown={chosen?.peak ?? null}
      onChoose={choose}
      onClose={() => setHereOpen(false)}
    />
  );

  const facts = useMemo(() => {
    if (!chosen || !from) return null;
    return type === 'solar' ? solarFacts(chosen as Eclipse, from) : lunarFacts(chosen as LunarEclipse, from);
  }, [type, chosen, from]);

  return (
    <Workspace
      progress={chosen && !features && !problem ? <MapProgress label="Drawing the eclipse…" /> : null}
      panel={
        <>
          <div data-started={id !== null || from !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <fieldset className="flex rounded-xl bg-tint p-1">
              <legend className="sr-only">Kind of eclipse</legend>
              {(['solar', 'lunar'] as const).map((option) => (
                <label
                  key={option}
                  className="flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold text-muted has-checked:bg-panel has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name="eclipse-type"
                    className="sr-only"
                    checked={type === option}
                    onChange={() => update({ type: option, id: null })}
                  />
                  {option === 'solar' ? 'Of the sun' : 'Of the moon'}
                </label>
              ))}
            </fieldset>

            {chosen && (
              <div className="rounded-xl bg-tint px-4 py-3">
                <p className="font-display text-lg font-bold tracking-tight">{longDate(chosen.peak)}</p>
                <p className="text-sm text-muted">
                  {KIND_LABEL[chosen.kind]} eclipse of the {type === 'solar' ? 'sun' : 'moon'}
                </p>
                <p className="mt-1 text-xs text-muted">
                  The sun and the moon are shown where each is overhead at the greatest eclipse, at{' '}
                  {momentLabel(chosen.peak, zone)}.
                </p>
              </div>
            )}
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}

            <PlaceSearch
              onPlace={(found) => {
                // A place chosen by name is known by it; a position is named once it is looked up.
                if (found.name !== formatPoint(found)) setNamed({ key: `${found.lat},${found.lon}`, name: found.name });
                place(found);
                surface?.showAll([found]);
              }}
            />
            {!from && <p className="text-sm text-muted">Or click the map to see what happens there.</p>}
            {/* On phones the map is above, with no room to float this on; it follows the place instead. */}
            {hereList && <div className="md:hidden">{hereList}</div>}
            {facts && (
              <section aria-label="At your place" className="flex flex-col gap-2 text-sm">
                <p role="status" className="font-semibold">
                  {facts.headline}
                </p>
                {facts.disc && <SunDisc {...facts.disc} />}
                <dl>
                  {facts.rows.map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 border-b border-line py-1.5 last:border-b-0">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-right font-medium tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <button
                  type="button"
                  className="min-h-10 self-end text-sm font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                  onClick={() => update({ from: null })}
                >
                  Clear the place
                </button>
              </section>
            )}

            <section aria-label="Eclipses" className="flex flex-col gap-3">
              {/* The decade, between its arrows, as one control. */}
              <div className="flex items-center justify-between rounded-2xl bg-tint p-1">
                <button
                  type="button"
                  className={DECADE_ARROW}
                  aria-label="Earlier decade"
                  disabled={decade <= FIRST_YEAR}
                  onClick={() => setBrowsed(decade - SPAN_YEARS)}
                >
                  ‹
                </button>
                <h2 className="flex flex-col items-center leading-tight">
                  <span className="font-display text-base font-bold tabular-nums">
                    {decade}–{Math.min(LAST_YEAR, decade + SPAN_YEARS - 1)}
                  </span>
                  <span className="text-[0.7rem] text-muted">
                    {listed.length} eclipses of the {type === 'solar' ? 'sun' : 'moon'}
                  </span>
                </h2>
                <button
                  type="button"
                  className={DECADE_ARROW}
                  aria-label="Later decade"
                  disabled={decade + SPAN_YEARS > LAST_YEAR}
                  onClick={() => setBrowsed(decade + SPAN_YEARS)}
                >
                  ›
                </button>
              </div>
              {/* A timeline, a year at a time: what is past is quieter, and the next one is marked. */}
              <ol className="flex flex-col gap-3">
                {yearsOf(listed).map(([year, eclipses]) => (
                  <li key={year} className="flex flex-col gap-1">
                    <h3 className="px-2 text-[0.7rem] font-semibold tracking-[0.1em] text-muted tabular-nums">
                      {year}
                    </h3>
                    <ul className="flex flex-col gap-0.5">
                      {eclipses.map((eclipse) => {
                        const past = now !== null && eclipse.peak < now;
                        const next = eclipse.id === upcoming?.id;
                        return (
                          <li key={eclipse.id}>
                            <button
                              type="button"
                              aria-pressed={eclipse.id === chosen?.id}
                              aria-label={`${longDate(eclipse.peak)}, ${KIND_LABEL[eclipse.kind].toLowerCase()}${next ? ', the next' : ''}`}
                              className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-sm transition-colors hover:bg-tint aria-pressed:bg-tint aria-pressed:ring-1 aria-pressed:ring-accent ${past ? 'opacity-60 hover:opacity-100 aria-pressed:opacity-100' : ''}`}
                              onClick={() => {
                                setBrowsed(decade);
                                update({ id: eclipse.id });
                              }}
                            >
                              <Glyph type={type} kind={eclipse.kind} />
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="font-semibold tabular-nums">{dayAndMonth(eclipse.peak)}</span>
                                <span className="text-xs text-muted">{weekday(eclipse.peak)}</span>
                              </span>
                              {next && (
                                <span className="rounded-full bg-accent px-2 py-0.5 text-[0.7rem] font-semibold text-on-accent">
                                  Next
                                </span>
                              )}
                              <Pill kind={eclipse.kind} />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </>
      }
      map={
        ready && (
          <div className="relative size-full">
            <MapCanvas
              basemap={basemap}
              onBasemapChange={(next) => update({ basemap: next })}
              scaleUnit={DISTANCE_UNITS[unit].scale}
              camera={camera ?? WORLD_CAMERA}
              panelBeside
              label="Map"
              onSurface={setSurface}
            />
            {/* To the right of the map, beside its controls; on phones the same list is in the panel instead. */}
            {hereList && (
              <div className="absolute top-4 right-16 z-10 hidden max-h-[calc(100%-6rem)] w-72 overflow-y-auto rounded-2xl bg-panel p-4 shadow-[0_1px_3px_rgb(15_35_25/0.12),0_12px_32px_rgb(15_35_25/0.16)] md:block">
                {hereList}
              </div>
            )}
            {from && !hereOpen && (
              <button
                type="button"
                className="absolute top-4 right-16 z-10 hidden min-h-11 cursor-pointer rounded-xl border border-line bg-panel px-3 text-sm font-semibold shadow-md hover:bg-tint md:block"
                onClick={() => setHereOpen(true)}
              >
                Eclipses here
              </button>
            )}
            {chosen && (
              <ShadowPlayer
                offset={offset}
                range={range}
                peak={chosen.peak}
                zone={zone}
                playing={playing}
                disabled={!features}
                onOffset={(minutes) => {
                  setPlaying(false);
                  setOffset(minutes);
                }}
                onPlay={() => setPlaying((now) => !now)}
                onWhole={() => {
                  setPlaying(false);
                  setOffset(null);
                }}
              />
            )}
          </div>
        )
      }
    />
  );
}
