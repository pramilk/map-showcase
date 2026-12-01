import type { ReactNode } from 'react';
import { FIELD_LABEL } from './fieldStyles';

interface Props {
  label: string;
  /** Says what clearing does, for those who cannot see which field the button belongs to. */
  clearLabel: string;
  /** Whether there is something to clear. */
  filled: boolean;
  onClear: () => void;
  /** The input. */
  children: ReactNode;
}

/** A labelled field with a way to empty it: date and time inputs offer none of their own everywhere. */
export function ClearableField({ label, clearLabel, filled, onClear, children }: Props) {
  return (
    <div className="relative flex min-w-0 flex-col">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the input is the children */}
      <label className={FIELD_LABEL}>
        {label}
        {children}
      </label>
      {filled && (
        <button
          type="button"
          className="absolute -top-1.5 right-0 min-h-7 px-1 text-xs font-semibold text-accent underline underline-offset-2"
          aria-label={clearLabel}
          onClick={onClear}
        >
          Clear
        </button>
      )}
    </div>
  );
}
