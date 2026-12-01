import { momentLabel } from '../domain/momentLabel';

interface Props {
  /** Minutes from the greatest eclipse, or null for the whole eclipse. */
  offset: number | null;
  /** How far either way the time can go, in minutes. */
  range: number;
  /** The greatest eclipse, in milliseconds. */
  peak: number;
  /** The time zone the clock time is told in, such as the chosen place's; the viewer's own if none. */
  zone?: string | undefined;
  playing: boolean;
  disabled: boolean;
  onOffset: (minutes: number) => void;
  onPlay: () => void;
  onWhole: () => void;
}

const MINUTE = 60_000;

/** Plays the eclipse: a button and a slider along the time of the eclipse, floating at the bottom of the map. */
export function ShadowPlayer({ offset, range, peak, zone, playing, disabled, onOffset, onPlay, onWhole }: Props) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-9 z-10 flex justify-center px-3">
      <fieldset className="pointer-events-auto flex w-[min(34rem,100%)] items-center gap-3 rounded-2xl border border-line bg-panel px-3 py-2 shadow-[0_1px_3px_rgb(15_35_25/0.12),0_10px_28px_rgb(15_35_25/0.18)]">
        <legend className="sr-only">Watch the eclipse go by</legend>
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play the eclipse'}
          disabled={disabled}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-on-accent disabled:cursor-default disabled:opacity-40"
          onClick={onPlay}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="currentColor">
            {playing ? <path d="M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.5z" /> : <path d="M6 3.5v13l11-6.5z" />}
          </svg>
        </button>
        <label className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs text-muted">
          <span className="flex justify-between gap-2">
            <span>Watch the eclipse go by</span>
            <span className="font-semibold whitespace-nowrap text-ink tabular-nums">
              {offset === null ? 'Whole eclipse' : momentLabel(peak + offset * MINUTE, zone)}
            </span>
          </span>
          <input
            type="range"
            min={-range}
            max={range}
            step={1}
            value={offset ?? 0}
            disabled={disabled}
            aria-label="Time, in minutes from the greatest eclipse"
            className="w-full accent-accent"
            onChange={(event) => onOffset(Number(event.target.value))}
          />
        </label>
        {offset !== null && (
          <button
            type="button"
            className="min-h-10 shrink-0 cursor-pointer rounded-lg border border-line px-2.5 text-xs font-semibold hover:bg-tint"
            onClick={onWhole}
          >
            Whole eclipse
          </button>
        )}
      </fieldset>
    </div>
  );
}
