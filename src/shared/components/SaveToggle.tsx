interface Props {
  saved: boolean;
  /** Which place, such as "stop 3". */
  place: string;
  onToggle: () => void;
}

/** A bookmark on a place's row: one press keeps the place in this browser, another forgets it. */
export function SaveToggle({ saved, place, onToggle }: Props) {
  return (
    <button
      type="button"
      className={`row-tool flex h-11 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-tint ${saved ? 'text-accent' : 'text-muted/60 hover:text-ink'}`}
      aria-pressed={saved}
      aria-label={`Save ${place}`}
      title={saved ? 'Saved in this browser. Press to remove it from saved places' : 'Save this place'}
      onClick={onToggle}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" stroke="currentColor" strokeWidth="1.7">
        <path d="M5.5 3h9v14l-4.5-3.2L5.5 17z" fill={saved ? 'currentColor' : 'none'} strokeLinejoin="round" />
      </svg>
    </button>
  );
}
