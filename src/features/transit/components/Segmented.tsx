import { useId } from 'react';

interface Props<T extends string | number> {
  /** Named for screen readers; shown above the control when `showLegend`. */
  legend: string;
  showLegend?: boolean;
  options: readonly { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** A row of choices of which one is on: radio buttons drawn as one sliding pill. */
export function Segmented<T extends string | number>({
  legend,
  showLegend = true,
  options,
  value,
  onChange,
}: Props<T>) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend
        className={showLegend ? 'mb-1.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase' : 'sr-only'}
      >
        {legend}
      </legend>
      <div className="flex rounded-xl bg-tint p-1">
        {options.map((option) => (
          <label
            key={String(option.value)}
            title={option.hint}
            className="relative flex min-h-9 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-sm font-semibold text-muted transition-colors hover:text-ink has-checked:bg-panel has-checked:text-ink has-checked:shadow-[0_1px_2px_rgb(15_35_25/0.14),0_2px_8px_rgb(15_35_25/0.08)] has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
