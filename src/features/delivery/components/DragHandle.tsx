import type { ReorderHandle } from './useReorder';

/** Six dots to grab a row by. */
export function DragHandle({ label, handlers }: { label: string; handlers: ReorderHandle }) {
  return (
    <button
      type="button"
      className="row-tool flex min-h-12 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted/70 hover:text-ink active:cursor-grabbing"
      aria-label={label}
      title="Drag to set the order, or use the arrow keys"
      {...handlers}
    >
      <svg viewBox="0 0 8 14" aria-hidden="true" className="h-3.5 w-2" fill="currentColor">
        <circle cx="1.5" cy="2" r="1.3" />
        <circle cx="6.5" cy="2" r="1.3" />
        <circle cx="1.5" cy="7" r="1.3" />
        <circle cx="6.5" cy="7" r="1.3" />
        <circle cx="1.5" cy="12" r="1.3" />
        <circle cx="6.5" cy="12" r="1.3" />
      </svg>
    </button>
  );
}
