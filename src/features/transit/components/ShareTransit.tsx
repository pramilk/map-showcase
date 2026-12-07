import { type ReactNode, useEffect, useState } from 'react';
import { Dialog } from '../../../shared/components/Dialog';
import { printText } from '../../../shared/print/printText';

const ACTION =
  'flex min-h-10 min-w-16 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors';
const PRIMARY = `${ACTION} bg-accent text-on-accent`;
const SECONDARY = `${ACTION} border border-line hover:bg-tint`;
/** How long a notice stays. */
const NOTICE_MS = 2500;

const Option = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <li className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted">{note}</span>
    </span>
    {children}
  </li>
);

interface Props {
  /** The steps of the chosen journey, as text, when there is one. */
  directions: string | null;
}

/** Sharing the map: its address, which keeps the places, day, time and limit, and the directions as text. */
export function ShareTransit({ directions }: Props) {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice('Copying is blocked in this browser.');
    }
  };
  /** The share sheet where there is one, as on phones; otherwise the clipboard. */
  const send = async () => {
    const url = window.location.href;
    if (navigator.share) await navigator.share({ title: 'Transit map', url }).catch(() => {});
    else await copy(url, 'Link copied.');
  };

  return (
    <Dialog
      title="Share"
      buttonLabel="Share"
      buttonClass="flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-tint"
      button={
        <>
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path
              d="M10 12.5V3m0 0L6.5 6.5M10 3l3.5 3.5M5 10.5V16h10v-5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Share
        </>
      }
    >
      <ul className="flex flex-col gap-2">
        <Option title="This map" note="The places, day, time and limit, as a link">
          <button type="button" className={PRIMARY} aria-label="Send link" onClick={send}>
            Send
          </button>
          <button
            type="button"
            className={SECONDARY}
            aria-label="Copy link"
            onClick={() => copy(window.location.href, 'Link copied.')}
          >
            Copy
          </button>
        </Option>
        {directions && (
          <Option title="Directions" note="The chosen way, step by step, to copy or print">
            <button
              type="button"
              className={SECONDARY}
              aria-label="Copy directions"
              onClick={() => copy(directions, 'Directions copied.')}
            >
              Copy
            </button>
            <button
              type="button"
              className={SECONDARY}
              aria-label="Print directions"
              onClick={() => printText('Directions', directions)}
            >
              Print
            </button>
          </Option>
        )}
      </ul>
      <p role="status" className="min-h-4 text-xs text-muted">
        {notice || 'Anyone with the link sees the same places on the map.'}
      </p>
    </Dialog>
  );
}
