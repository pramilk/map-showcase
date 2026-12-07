import type { CSSProperties, ReactNode } from 'react';

interface Props {
  /** Shown small and in capitals above the slider. */
  label: string;
  /** What the slider is read out as; the label where left out. */
  name?: string;
  /** The value as read, such as "15 min", shown large beside the label. */
  valueText: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  /** What the two ends of the track mean, shown under it, such as "5 min" and "60 min". */
  ends?: readonly [string, string];
  /** A line under the slider, for what the value means. */
  hint?: ReactNode;
  /** Colours the filled part from green through yellow to red as the value rises, for a cost such as time or distance. */
  heat?: boolean;
}

/** The colour of a share of the way along a scale from green, through yellow, to red. */
export const heatColor = (share: number) => `hsl(${Math.round(140 - 140 * Math.min(1, Math.max(0, share)))} 72% 38%)`;

/** A value picked on a track: the label and the value read above it, the part up to the thumb in the accent colour. */
export function SliderField({ label, name, valueText, min, max, step = 1, value, onChange, ends, hint, heat }: Props) {
  const share = (Math.min(max, Math.max(min, value)) - min) / Math.max(1, max - min);
  const fill = `${(share * 100).toFixed(2)}%`;
  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1">
        <span className="flex items-baseline justify-between">
          <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">{label}</span>
          <strong className="font-display text-2xl font-bold tracking-tight tabular-nums">{valueText}</strong>
        </span>
        <input
          type="range"
          className="slider"
          style={{ '--fill': fill, ...(heat && { '--fill-color': heatColor(share) }) } as CSSProperties}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={name ?? label}
          aria-valuetext={valueText}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </label>
      {ends && (
        <span className="flex justify-between text-[0.7rem] font-semibold text-muted tabular-nums" aria-hidden="true">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </span>
      )}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
