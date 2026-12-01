import { type ReactNode, useId, useRef } from 'react';

interface Props {
  title: string;
  /** What the button that opens it shows. */
  button: ReactNode;
  buttonClass: string;
  /** Names the button when what it shows does not. */
  buttonLabel?: string;
  children: ReactNode;
}

/** A button and the window it pops open over the page. Escape, Close or a click outside shuts it. */
export function Dialog({ title, button, buttonClass, buttonLabel, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        className={buttonClass}
        aria-haspopup="dialog"
        aria-label={buttonLabel}
        onClick={() => dialog.current?.showModal()}
      >
        {button}
      </button>
      {/* A click on the dimmed page around the box closes it; Escape does so natively. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard way out is Escape */}
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        className="m-auto max-h-[min(36rem,calc(100svh-2rem))] w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/45"
        onClick={(event) => event.target === dialog.current && close()}
      >
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id={heading} className="font-display text-lg font-bold tracking-tight">
              {title}
            </h2>
            <button
              type="button"
              className="flex min-h-10 cursor-pointer items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-tint"
              onClick={close}
            >
              Close
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
