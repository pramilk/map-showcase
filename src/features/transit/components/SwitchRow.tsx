import type { ReactNode } from 'react';

interface Props {
  icon: ReactNode;
  label: string;
  hint: ReactNode;
  checked: boolean;
  /** Held as it is, for now: the switch is shown but cannot be turned. */
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** A setting turned on and off: an icon, what it is and a word on it, and a switch. */
export function SwitchRow({ icon, label, hint, checked, disabled = false, onChange }: Props) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2 text-sm has-disabled:cursor-default has-focus-visible:outline-2 has-focus-visible:outline-accent">
      {icon}
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        <span className="text-xs text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative ml-auto h-6 w-10 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-accent after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-panel after:shadow after:transition-transform peer-checked:after:translate-x-4 peer-disabled:opacity-60"
      />
    </label>
  );
}
