import { useEffect, useState } from 'react';

/** Work that is done sooner than this is not announced: a bar that flashes up and goes is only a distraction. */
export const SHOW_AFTER_MS = 500;

interface Props {
  /** What is being done, such as "Finding the way, part 1 of 3". */
  label: string;
  /** Seconds since it began; left out where counting would mean nothing. */
  seconds?: number;
  /** How far it is, for a bar that fills; without them the bar moves to say it is working. */
  done?: number;
  total?: number;
  /** Stops it, if it can be stopped. */
  onCancel?: () => void;
  /** How long the work must have gone on before the bar shows. */
  after?: number;
}

/**
 * Progress of a calculation, floating at the top centre of the map, where the eye is, instead of in a panel that may be
 * folded or scrolled out of sight. Give it to `Workspace` as `progress`.
 */
export function MapProgress({ label, seconds, done = 0, total = 0, onCancel, after = SHOW_AFTER_MS }: Props) {
  // It is mounted when the work begins and removed when it ends, so its age is how long the work has gone on.
  const [shown, setShown] = useState(after <= 0);
  useEffect(() => {
    if (after <= 0) return;
    const timer = setTimeout(() => setShown(true), after);
    return () => clearTimeout(timer);
  }, [after]);
  if (!shown) return null;
  return (
    <div
      role="status"
      className="flex w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-2 rounded-2xl border border-line bg-panel px-4 py-3 shadow-[0_1px_3px_rgb(15_35_25/0.12),0_10px_28px_rgb(15_35_25/0.18)]"
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 font-semibold">{label}</span>
        {seconds !== undefined && <span className="shrink-0 text-xs text-muted tabular-nums">{seconds} s</span>}
      </div>
      {/* Without a total the bar has no value, which draws it as moving. */}
      <progress
        className="h-1.5 w-full accent-accent"
        max={total > 0 ? total : undefined}
        value={done > 0 ? done : undefined}
      />
      {onCancel && (
        <button
          type="button"
          className="min-h-9 cursor-pointer self-end rounded-lg border border-line px-3 text-xs font-semibold hover:bg-tint"
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
    </div>
  );
}
