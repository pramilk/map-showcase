import { type FormEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { locatorOf, outlinePath } from '../domain/outlineDrawing';
import {
  type Answer,
  type Answering,
  askedAt,
  bestRun,
  isRight,
  type Level,
  newRound,
  type OutlineSet,
  type Place,
  placesOf,
  type Question,
  type RawShape,
  scoreOf,
  seeded,
  verdict,
} from '../domain/outlineGame';
import { readBest, writeBest } from '../services/bestScores';

export type Loader = (set: OutlineSet) => Promise<readonly RawShape[]>;

/** The shapes are large, and only this page wants them, so they are fetched when a set is chosen. */
const defaultLoad: Loader = async (set) =>
  set === 'states'
    ? (await import('../data/usStates')).US_STATES
    : (await import('../../../shared/world/worldCountries110m')).WORLD_COUNTRIES;

const SETS: { id: OutlineSet; label: string; note: string; noun: string }[] = [
  { id: 'countries', label: 'Countries', note: 'of the world', noun: 'country' },
  { id: 'states', label: 'States', note: 'of the United States', noun: 'state' },
];
const LEVELS: { id: Level; label: string; note: string }[] = [
  { id: 'easy', label: 'Easier', note: 'the bigger places' },
  { id: 'medium', label: 'Medium', note: 'most of them' },
  { id: 'hard', label: 'Harder', note: 'every one, small ones too' },
];
const WAYS: { id: Answering; label: string; note: string }[] = [
  { id: 'choose', label: 'Choose', note: 'from four names' },
  { id: 'type', label: 'Type', note: 'the name yourself' },
];

const SHAPE_SIZE = 360;
const BUTTON =
  'min-h-12 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-50';

interface Config {
  set: OutlineSet;
  level: Level;
  answering: Answering;
}

type Phase = 'setup' | 'asking' | 'answered' | 'done';

/** A row of choices, one of which is on. */
function Choice<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string; note: string }[];
  disabled: boolean;
  onChange: (next: T) => void;
}) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2 disabled:opacity-60">
      <legend className="mb-1 text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">{label}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((option) => (
          <label
            key={option.id}
            className="flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border border-line px-3 py-2 text-left has-checked:border-transparent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={label}
              className="sr-only"
              checked={value === option.id}
              onChange={() => onChange(option.id)}
            />
            <span className="text-sm font-semibold">{option.label}</span>
            <span className="text-[0.7rem] leading-tight opacity-80">{option.note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A place alone: all that there is to go on. */
function Outline({ place, label, size = SHAPE_SIZE }: { place: Place; label: string; size?: number }) {
  const d = useMemo(() => outlinePath(place, size), [place, size]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="mx-auto w-full max-w-[22rem]">
      <path d={d} className="fill-accent/85 stroke-accent" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Where a place is, among all the others. */
function Where({ set, places, marked }: { set: OutlineSet; places: readonly Place[]; marked: Place }) {
  const map = useMemo(() => locatorOf(set, places, marked.id, 420), [set, places, marked.id]);
  return (
    <svg
      viewBox={`0 0 ${map.width} ${map.height}`}
      role="img"
      aria-label={`Where ${marked.name} is`}
      className="w-full rounded-xl bg-tint"
    >
      {map.all.map(({ id, d }) => (
        <path key={id} d={d} className="fill-line stroke-panel" strokeWidth="0.5" />
      ))}
      <path
        d={map.marked}
        className="fill-route stroke-route"
        strokeWidth="2.5"
        strokeLinejoin="round"
        fillOpacity="0.9"
      />
    </svg>
  );
}

interface Props {
  /** The static heading and introduction, rendered by the page. */
  children: ReactNode;
  load?: Loader;
  /** Makes the questions the same every time, for tests. */
  seed?: number;
}

export function OutlineWorkspace({ children, load = defaultLoad, seed }: Props) {
  const [config, setConfig] = useState<Config>({ set: 'countries', level: 'easy', answering: 'choose' });
  const [places, setPlaces] = useState<{ set: OutlineSet; list: Place[] } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('setup');
  const [round, setRound] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [typed, setTyped] = useState('');
  const [best, setBest] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const typing = useRef<HTMLInputElement>(null);
  const listId = useId();
  useEffect(() => setReady(true), []);

  // The places of the chosen set, fetched when it is chosen.
  useEffect(() => {
    let current = true;
    setProblem(null);
    load(config.set).then(
      (shapes) => current && setPlaces({ set: config.set, list: placesOf(config.set, shapes) }),
      () => current && setProblem('The shapes could not be loaded. Reload the page to try again.'),
    );
    return () => {
      current = false;
    };
  }, [config.set, load]);

  const everyPlace = places?.set === config.set ? places.list : null;
  const key = `${config.set}-${config.level}`;
  useEffect(() => setBest(readBest(key)), [key]);

  const playing = phase === 'asking' || phase === 'answered';
  const index = phase === 'answered' ? answers.length - 1 : answers.length;
  const question = playing ? round[index] : undefined;
  const last = answers.at(-1);
  const noun = SETS.find((entry) => entry.id === config.set)?.noun ?? 'place';
  /** The choices and the typed answer, after an answer, say which was right. */
  const given = phase === 'answered' ? (last?.given ?? null) : null;

  const start = () => {
    if (!everyPlace) return;
    const asked = askedAt(everyPlace, config.set, config.level);
    setRound(newRound(asked, everyPlace, seeded(seed ?? Math.floor(Math.random() * 2 ** 32))));
    setAnswers([]);
    setTyped('');
    setPhase('asking');
  };

  const answer = (guess: string | null) => {
    if (!question || phase !== 'asking') return;
    const right =
      guess !== null &&
      (config.answering === 'choose' ? guess === question.place.name : isRight(guess, question.place));
    setAnswers([...answers, { given: guess, right }]);
    setPhase('answered');
  };

  const next = () => {
    setTyped('');
    if (answers.length >= round.length) {
      const score = scoreOf(answers);
      if (best === null || score > best) {
        writeBest(key, score);
        setBest(score);
      }
      setPhase('done');
    } else setPhase('asking');
  };

  // A typed answer is asked for with the keyboard open.
  useEffect(() => {
    if (phase === 'asking' && config.answering === 'type') typing.current?.focus();
  }, [phase, config.answering]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim()) answer(typed);
  };

  const names = useMemo(() => (everyPlace ?? []).map((place) => place.name).sort(), [everyPlace]);
  const score = scoreOf(answers);

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={playing || phase === 'done'}>{children}</div>
          <div className="flex flex-col gap-5 border-t border-line pt-5">
            {playing ? (
              <section aria-label="Your round" className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <p className="font-display text-lg font-bold">
                    Question {index + 1} <span className="text-muted">of {round.length}</span>
                  </p>
                  <p className="text-sm text-muted tabular-nums">
                    {score} right{bestRun(answers) > 1 ? ` · best run ${bestRun(answers)}` : ''}
                  </p>
                </div>
                <progress
                  className="h-1.5 w-full accent-accent"
                  max={round.length}
                  value={answers.length}
                  aria-label="Progress through the round"
                />
                <div className="flex gap-2">
                  {phase === 'asking' && (
                    <button type="button" className={BUTTON} onClick={() => answer(null)}>
                      Skip
                    </button>
                  )}
                  <button type="button" className={BUTTON} onClick={() => setPhase('setup')}>
                    Stop the round
                  </button>
                </div>
              </section>
            ) : (
              <>
                <Choice
                  label="Guess the outline of"
                  value={config.set}
                  options={SETS.map(({ id, label, note }) => ({ id, label, note }))}
                  disabled={!ready}
                  onChange={(set) => setConfig({ ...config, set })}
                />
                <Choice
                  label="How hard"
                  value={config.level}
                  options={LEVELS}
                  disabled={!ready}
                  onChange={(level) => setConfig({ ...config, level })}
                />
                <Choice
                  label="How to answer"
                  value={config.answering}
                  options={WAYS}
                  disabled={!ready}
                  onChange={(answering) => setConfig({ ...config, answering })}
                />
                <button
                  type="button"
                  className="min-h-12 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:cursor-default disabled:opacity-50"
                  disabled={!ready || !everyPlace}
                  onClick={start}
                >
                  {everyPlace ? (phase === 'done' ? 'Play again' : 'Start a round of 10') : 'Loading the shapes…'}
                </button>
                {best !== null && (
                  <p className="text-sm text-muted">
                    Your best at this level: <strong className="text-ink">{best} of 10</strong>. It is kept in this
                    browser only.
                  </p>
                )}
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
        <div className="flex flex-col gap-4 p-4 md:h-full md:overflow-y-auto md:pl-[24.5rem]">
          {question && (
            <section
              aria-label="The question"
              className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-3xl border border-line bg-panel p-5 shadow-sm"
            >
              <Outline place={question.place} label={`The outline of a ${noun} to be guessed`} />
              <h2 className="text-center font-display text-xl font-bold">Which {noun} is this?</h2>

              {config.answering === 'choose' ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {question.choices.map((choice) => {
                    const isAnswer = choice === question.place.name;
                    const state =
                      phase !== 'answered'
                        ? ''
                        : isAnswer
                          ? 'border-transparent bg-accent text-on-accent'
                          : choice === given
                            ? 'border-route bg-route/10 text-route'
                            : 'opacity-50';
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={phase === 'answered'}
                        aria-pressed={phase === 'answered' ? choice === given : undefined}
                        className={`${BUTTON} disabled:opacity-100 ${state}`}
                        onClick={() => answer(choice)}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              ) : phase === 'asking' ? (
                <form className="flex gap-2" onSubmit={submit}>
                  <input
                    ref={typing}
                    list={listId}
                    aria-label={`Name of the ${noun}`}
                    placeholder={`Type the name of the ${noun}`}
                    autoComplete="off"
                    autoCapitalize="words"
                    className="min-h-12 min-w-0 flex-1 rounded-xl border border-line bg-panel px-4 text-base"
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                  />
                  <datalist id={listId}>
                    {names.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                  <button
                    type="submit"
                    disabled={!typed.trim()}
                    className="min-h-12 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent disabled:opacity-50"
                  >
                    Answer
                  </button>
                </form>
              ) : null}

              {phase === 'answered' && last && (
                <div role="status" className="flex flex-col gap-3">
                  <p
                    className={`rounded-xl px-4 py-3 text-center font-semibold ${last.right ? 'bg-accent/15 text-accent' : 'bg-route/10 text-route'}`}
                  >
                    {last.right ? 'Right! ' : last.given === null ? 'Skipped. ' : 'Not quite. '}
                    It is {question.place.name}.
                  </p>
                  {everyPlace && <Where set={config.set} places={everyPlace} marked={question.place} />}
                  <button
                    type="button"
                    className="min-h-12 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent"
                    onClick={next}
                    // Reached by the keyboard straight away, so that a round can be played without the mouse.
                    // biome-ignore lint/a11y/noAutofocus: the one thing to do next
                    autoFocus
                  >
                    {answers.length >= round.length ? 'See how you did' : 'Next'}
                  </button>
                </div>
              )}
            </section>
          )}

          {phase === 'done' && (
            <section
              aria-label="Your result"
              className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-3xl border border-line bg-panel p-6 shadow-sm"
            >
              <p className="text-center text-xs font-semibold tracking-[0.1em] text-muted uppercase">Your round</p>
              <p className="text-center font-display text-6xl font-bold tracking-tight">
                {score}
                <span className="text-3xl text-muted"> of {round.length}</span>
              </p>
              <p className="text-center">{verdict(score, round.length)}</p>
              {bestRun(answers) > 1 && (
                <p className="text-center text-sm text-muted">Longest run: {bestRun(answers)} right in a row.</p>
              )}
              {round.some((_, i) => !answers[i]?.right) && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-xs font-semibold tracking-[0.1em] text-muted uppercase">To learn from</h2>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {round.flatMap((entry, i) =>
                      answers[i]?.right
                        ? []
                        : [
                            <li
                              key={entry.place.id}
                              className="flex items-center gap-3 rounded-xl border border-line p-2"
                            >
                              <span className="size-16 shrink-0">
                                <Outline place={entry.place} label={`The outline of ${entry.place.name}`} size={120} />
                              </span>
                              <span className="min-w-0">
                                <span className="block font-semibold">{entry.place.name}</span>
                                {answers[i]?.given && (
                                  <span className="block truncate text-xs text-muted">
                                    You said {answers[i]?.given}
                                  </span>
                                )}
                              </span>
                            </li>,
                          ],
                    )}
                  </ul>
                </div>
              )}
            </section>
          )}

          {phase === 'setup' && everyPlace && <Teaser set={config.set} places={everyPlace} />}
        </div>
      }
    />
  );
}

/** Before the round: a few outlines to be curious about, with nothing to say what they are. */
function Teaser({ set, places }: { set: OutlineSet; places: readonly Place[] }) {
  const some = useMemo(() => {
    const pool = askedAt(places, set, 'easy');
    const random = seeded(set === 'states' ? 11 : 5);
    return [...pool].sort(() => random() - 0.5).slice(0, 3);
  }, [set, places]);
  return (
    <section
      aria-label="A taste"
      className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-3xl border border-line bg-panel p-6 shadow-sm"
    >
      <h2 className="text-center font-display text-xl font-bold">Can you tell these apart?</h2>
      <div className="grid grid-cols-3 gap-3">
        {some.map((place) => (
          <Outline key={place.id} place={place} label="An outline to be guessed" size={200} />
        ))}
      </div>
      <p className="text-center text-sm text-muted">
        Ten outlines a round. Pick a set and how hard it should be, then press Start.
      </p>
    </section>
  );
}
