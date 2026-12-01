interface Props {
  /** Says what is removed. */
  label: string;
  onClick: () => void;
  /** For rows short of room. */
  narrow?: boolean;
}

/** A cross that removes one item from a list. */
export function RemoveButton({ label, onClick, narrow = false }: Props) {
  return (
    <button
      type="button"
      className={`row-tool flex h-11 ${narrow ? 'w-8' : 'w-11'} shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-tint hover:text-ink`}
      aria-label={label}
      onClick={onClick}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" stroke="currentColor" strokeWidth="1.8">
        <path d="M3 3l10 10M13 3L3 13" strokeLinecap="round" />
      </svg>
    </button>
  );
}
