import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { MapProgress } from '../../../shared/components/MapProgress';
import { Workspace } from '../../../shared/components/Workspace';
import { PlaceSearch } from '../../../shared/gazetteer/PlaceSearch';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { PIECE_COUNTS } from '../domain/cutting';
import { decodeJigsawView, EMPTY_JIGSAW, encodeJigsawView, type JigsawViewState } from '../domain/jigsawViewState';
import { surprise } from '../domain/places';
import { makePuzzle, type Puzzle, type PuzzleMaker } from '../services/makePuzzle';
import { PuzzleBoard } from './PuzzleBoard';

const SIZES: Record<number, { label: string; note: string }> = {
  24: { label: '24', note: 'a quick one' },
  60: { label: '60', note: 'easy' },
  120: { label: '120', note: 'a good puzzle' },
  250: { label: '250', note: 'hard' },
  500: { label: '500', note: 'a long evening' },
};

const BUTTON =
  'min-h-12 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-50';
const PRIMARY =
  'min-h-12 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:cursor-default disabled:opacity-50';
const noop = () => undefined;

const clock = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  /** Makes the puzzle from the map; tests give another, as a test has no map to take a picture of. */
  maker?: PuzzleMaker;
}

export function JigsawWorkspace({ children, maker = makePuzzle }: Props) {
  const { state, setState, ready } = useFragmentState<JigsawViewState>(
    EMPTY_JIGSAW,
    decodeJigsawView,
    encodeJigsawView,
  );
  const { pieces, turned, basemap, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const mapBox = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [placed, setPlaced] = useState(0);
  const [peek, setPeek] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  /** When the round began, and when it was finished; while it is not, the clock runs. */
  const [began, setBegan] = useState(0);
  const [ended, setEnded] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const update = useCallback(
    (change: Partial<JigsawViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  useMapInteraction(surface, {
    camera,
    points: [],
    dragLayerId: 'none',
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: noop,
    onDrag: noop,
  });

  // Whether the screen is touched, known only once the page runs: the page made ahead of time cannot say.
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia?.('(pointer: coarse)').matches ?? false), []);
  const suggested = touch ? 60 : 120;

  const make = async () => {
    if (!surface || !mapBox.current || !frame.current) return;
    setProblem(null);
    setProgress({ label: 'Taking a picture of the map…', done: 0, total: 0 });
    try {
      const made = await maker({
        surface,
        mapBox: mapBox.current,
        frame: frame.current,
        pieces,
        turned,
        onProgress: (done, total) => setProgress({ label: `Cutting the pieces, ${done} of ${total}`, done, total }),
      });
      setPuzzle(made);
      setPlaced(0);
      setPeek(false);
      setEnded(null);
      setBegan(Date.now());
      setNow(Date.now());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The puzzle could not be made. Try again.');
    } finally {
      setProgress(null);
    }
  };

  // The clock, until the puzzle is done.
  useEffect(() => {
    if (!puzzle || ended !== null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [puzzle, ended]);

  const total = puzzle?.board.pieces.length ?? 0;
  const solved = ended !== null;

  const surpriseMe = () => {
    const next = surprise(Math.random, place ?? undefined);
    setPlace(next.name);
    surface?.setCamera({ lat: next.lat, lon: next.lon, zoom: next.zoom, bearing: 0, pitch: 0 });
  };

  return (
    <Workspace
      tall={puzzle !== null}
      progress={progress && <MapProgress label={progress.label} done={progress.done} total={progress.total} />}
      panel={
        <>
          <div data-started={puzzle !== null}>{children}</div>
          <div className="flex flex-col gap-5 border-t border-line pt-5">
            {puzzle ? (
              <section aria-label="Your puzzle" className="flex flex-col gap-3">
                {solved ? (
                  <div role="status" className="rounded-2xl bg-accent/15 p-4 text-center">
                    <p className="font-display text-2xl font-bold text-accent">Done!</p>
                    <p className="text-sm">
                      {total} pieces in {clock((ended ?? 0) - began)}.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-baseline justify-between">
                      <p className="font-display text-lg font-bold tabular-nums">
                        {placed} <span className="text-muted">of {total} in place</span>
                      </p>
                      <p className="text-sm text-muted tabular-nums">
                        <span className="sr-only">Time so far: </span>
                        {clock(now - began)}
                      </p>
                    </div>
                    <progress
                      className="h-1.5 w-full accent-accent"
                      max={total}
                      value={placed}
                      aria-label="Pieces in place"
                    />
                    <div className="rounded-xl bg-tint p-3">
                      <h2 className="mb-1.5 text-sm font-semibold">How to play</h2>
                      <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-xs leading-relaxed">
                        <li>
                          <strong>Pick up a piece:</strong> point at it (the pointer becomes a hand) and press the mouse
                          button, or put your finger on it.
                        </li>
                        <li>
                          <strong>Move it:</strong> keep pressing and drag. Let go to put it down. The piece you last
                          touched glows yellow.
                        </li>
                        <li>
                          <strong>Fit it:</strong> let go of it beside a piece it belongs to, or near its place in the
                          dashed frame. It snaps in; pieces joined move as one, and pieces in the frame stay there.
                        </li>
                        {puzzle.board.turned && (
                          <li>
                            <strong>Turn it:</strong> click or tap the piece without dragging, press R, or use ⟲ ⟳. A
                            piece only fits the right way up.
                          </li>
                        )}
                        <li>
                          <strong>Move around:</strong> drag an empty part of the table. Zoom with the wheel, two
                          fingers, or + and −. Fit shows the whole table.
                        </li>
                      </ol>
                      <p className="mt-2 text-xs text-muted">
                        Keyboard: click a piece, then move it with the arrow keys (Shift for bigger steps)
                        {puzzle.board.turned ? ' and turn it with R' : ''}.
                      </p>
                    </div>
                  </>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={BUTTON} aria-pressed={peek} onClick={() => setPeek((on) => !on)}>
                    {peek ? 'Hide the picture' : 'Peek at the picture'}
                  </button>
                  <button
                    type="button"
                    className={solved ? PRIMARY : BUTTON}
                    onClick={() => {
                      setPuzzle(null);
                      setPeek(false);
                    }}
                  >
                    {solved ? 'Make another' : 'New puzzle'}
                  </button>
                </div>
              </section>
            ) : (
              <>
                <section className="flex flex-col gap-2">
                  <h2 className="text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">
                    1. Choose the place
                  </h2>
                  <p className="text-xs leading-relaxed text-muted">
                    Move and zoom the map until the frame holds the picture you want to puzzle over. Or let the site
                    pick a place.
                  </p>
                  <PlaceSearch
                    onPlace={(found) => {
                      setPlace(found.name);
                      surface?.setCamera({ lat: found.lat, lon: found.lon, zoom: 12.5, bearing: 0, pitch: 0 });
                    }}
                  />
                  <button type="button" className={BUTTON} disabled={!ready || !surface} onClick={surpriseMe}>
                    Surprise me
                  </button>
                  {place && <p className="text-xs text-muted">Showing {place}.</p>}
                </section>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">
                    2. How many pieces?
                  </legend>
                  <div className="grid grid-cols-5 gap-1.5">
                    {PIECE_COUNTS.map((count) => (
                      <label
                        key={count}
                        className="flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl border border-line px-1 py-2 text-center has-checked:border-transparent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
                      >
                        <input
                          type="radio"
                          name="pieces"
                          className="sr-only"
                          checked={pieces === count}
                          disabled={!ready}
                          onChange={() => update({ pieces: count })}
                        />
                        <span className="text-sm font-bold tabular-nums">{SIZES[count]?.label}</span>
                        <span className="text-[0.6rem] leading-tight opacity-80">{SIZES[count]?.note}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-muted">
                    {touch
                      ? `On a phone, ${suggested} pieces or fewer are comfortable.`
                      : `${suggested} pieces is a good start.`}
                    {pieces >= 250 && ' This many pieces are small; zoom in to place them.'}
                  </p>
                  <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm has-checked:border-accent">
                    <input
                      type="checkbox"
                      className="size-4 accent-accent"
                      checked={turned}
                      disabled={!ready}
                      onChange={(event) => update({ turned: event.target.checked })}
                    />
                    <span>
                      <span className="font-semibold">Turned pieces</span>
                      <span className="block text-xs text-muted">Harder: turn each piece the right way up too.</span>
                    </span>
                  </label>
                </fieldset>

                <button
                  type="button"
                  className={PRIMARY}
                  disabled={!ready || !surface || progress !== null}
                  onClick={make}
                >
                  Make the puzzle
                </button>
                <p className="text-xs leading-relaxed text-muted">
                  The picture is what is inside the frame. It is made in your browser and goes nowhere.
                </p>
              </>
            )}
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
          </div>
        </>
      }
      map={
        puzzle ? (
          <div className="size-full p-3 md:pl-[24.5rem]">
            <PuzzleBoard
              board={puzzle.board}
              sprites={puzzle.sprites}
              picture={puzzle.picture}
              peek={peek}
              onProgress={(count, done) => {
                setPlaced(count);
                if (done) setEnded(Date.now());
              }}
            />
          </div>
        ) : (
          ready && (
            <div ref={mapBox} className="relative size-full">
              <MapCanvas
                basemap={basemap}
                onBasemapChange={(next) => update({ basemap: next })}
                scaleUnit={DISTANCE_UNITS[unit].scale}
                camera={camera ?? { lat: 48.8566, lon: 2.3522, zoom: 12.5, bearing: 0, pitch: 0 }}
                panelBeside
                label="Map"
                onSurface={setSurface}
              />
              {/* The frame that is the picture: a viewfinder over the map, with the rest of it dimmed. */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5 md:left-[24.5rem]">
                <div
                  ref={frame}
                  aria-hidden="true"
                  className="aspect-[3/2] max-h-full w-full max-w-[56rem] rounded-lg border-2 border-white shadow-[0_0_0_9999px_rgb(10_25_20/0.42)]"
                />
              </div>
            </div>
          )
        )
      }
    />
  );
}
