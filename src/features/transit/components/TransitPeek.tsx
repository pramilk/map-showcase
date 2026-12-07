import { formatFare } from '../domain/fares';
import { formatClock, formatDuration } from '../domain/formatTime';
import type { Journey } from '../domain/journeys';
import { bandColors, bandEdges } from '../domain/reachBands';
import type { TransitMode } from '../domain/transitViewState';
import { LegChips } from './JourneyList';

interface Props {
  mode: TransitMode;
  /** The map is of where you can start from to arrive by a time. */
  arrive: boolean;
  hasStart: boolean;
  hasEnd: boolean;
  loading: boolean;
  problem: string | null;
  /** Minutes after midnight, and the kind of day, as searched. */
  at: number;
  limit: number;
  /** The way chosen in a trip, and whether a trip was asked for and none was found. */
  journey: Journey | null;
  noWay: boolean;
  currency: string | null;
  onExample: () => void;
  exampleDisabled: boolean;
}

/** The strip that stays above the map when the sheet is closed: what the map is showing, in a line or two. */
export function TransitPeek(props: Props) {
  const { mode, arrive, hasStart, hasEnd, loading, problem, at, limit, journey, noWay, currency } = props;
  const when = `${arrive ? 'Arrive by' : 'Leave'} ${formatClock(at * 60)}`;

  if (problem) {
    return (
      // The panel has the alert, which is announced; this is the same words where the panel is closed.
      <p className="text-sm text-route">{problem}</p>
    );
  }
  if (!hasStart) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="flex min-w-0 flex-col leading-snug">
          <span className="font-display text-base font-bold tracking-tight">
            {mode === 'trip' ? 'Where are you going?' : arrive ? 'Where do you need to be?' : 'Where do you start?'}
          </span>
          <span className="text-xs text-muted">Tap the map to place the pin.</span>
        </p>
        <button
          type="button"
          disabled={props.exampleDisabled}
          className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold text-accent"
          onClick={props.onExample}
        >
          Try an example
        </button>
      </div>
    );
  }
  if (mode === 'trip') {
    if (!hasEnd) {
      return (
        <p className="flex flex-col leading-snug">
          <span className="font-display text-base font-bold tracking-tight">Now tap where you are going</span>
          <span className="text-xs text-muted">Or open the options and type the two places.</span>
        </p>
      );
    }
    if (loading && !journey) return <p className="text-sm text-muted">Finding the ways to go…</p>;
    if (noWay || !journey) {
      return (
        <p className="flex flex-col leading-snug">
          <span className="font-display text-base font-bold tracking-tight">No way by transit</span>
          <span className="text-xs text-muted">Try another time, day or a longer walk. {when}.</span>
        </p>
      );
    }
    const priced = journey.fare && currency && journey.legs.some((leg) => leg.kind === 'ride');
    return (
      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-display text-lg font-bold tracking-tight tabular-nums">
            {formatClock(journey.depart)} – {formatClock(journey.arrive)}
          </span>
          <span className="text-sm font-semibold whitespace-nowrap tabular-nums">
            {formatDuration(journey.arrive - journey.depart)}
            {priced && journey.fare && currency && (
              <span className="text-muted">
                {' · '}
                {journey.fare.complete ? '' : 'from '}
                {formatFare(journey.fare.amounts.adult, currency)}
              </span>
            )}
          </span>
        </p>
        <LegChips journey={journey} />
      </div>
    );
  }
  const colors = bandColors(bandEdges(limit).length);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-display text-lg font-bold tracking-tight">
          {loading ? 'Mapping…' : `${limit} min by transit`}
        </span>
        <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{when}</span>
      </p>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted tabular-nums">0</span>
        <span className="flex flex-1 gap-0.5" role="img" aria-label={`Darkest is quickest, pale is ${limit} minutes`}>
          {colors.map((color, i) => (
            <span
              key={color + String(i)}
              className="h-2 flex-1 first:rounded-l-full last:rounded-r-full"
              style={{ background: color }}
            />
          ))}
        </span>
        <span className="text-xs text-muted tabular-nums">{limit} min</span>
      </div>
    </div>
  );
}
