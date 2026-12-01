interface Props {
  on: boolean;
  /** Which stop, such as "stop 3". */
  stop: string;
  onToggle: () => void;
}

/** A flag on each stop's row: one press makes it a priority, another takes that back. */
export function PriorityToggle({ on, stop, onToggle }: Props) {
  return (
    <button
      type="button"
      className={`row-tool flex h-11 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-tint ${on ? 'text-priority' : 'text-muted/60 hover:text-ink'}`}
      aria-pressed={on}
      aria-label={`Priority for ${stop}`}
      title={on ? 'Priority: served early. Press to remove' : 'Make this a priority stop'}
      onClick={onToggle}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4.5" stroke="currentColor" strokeWidth="1.7">
        <path d="M4.5 18V3" fill="none" strokeLinecap="round" />
        <path d="M4.5 3.5h11l-2.8 3.75L15.5 11h-11z" fill={on ? 'currentColor' : 'none'} strokeLinejoin="round" />
      </svg>
    </button>
  );
}
