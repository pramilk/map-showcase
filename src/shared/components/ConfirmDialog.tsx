import { type ReactNode, useEffect, useId, useRef } from 'react';

interface Props {
  open: boolean;
  title: string;
  /** What the button that goes ahead says. */
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
  children: ReactNode;
}

/**
 * A question in this site's own window over the page, rather than the browser's plain box. Escape, Cancel or a click
 * outside answers no.
 */
export function ConfirmDialog({ open, title, confirm, onConfirm, onCancel, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    // A click on the dimmed page around the box answers no; Escape does so natively, through `cancel`.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard way out is Escape
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/45"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => event.target === dialog.current && onCancel()}
    >
      <div className="flex flex-col gap-3 p-5">
        <h2 id={heading} className="font-display text-lg font-bold tracking-tight">
          {title}
        </h2>
        <div className="flex flex-col gap-2 text-sm text-muted">{children}</div>
        <div className="mt-1 flex justify-end gap-2">
          <button
            type="button"
            className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold hover:bg-tint"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="min-h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent"
            onClick={onConfirm}
          >
            {confirm}
          </button>
        </div>
      </div>
    </dialog>
  );
}
