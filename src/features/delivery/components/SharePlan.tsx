import { type ReactNode, useEffect, useState } from 'react';
import { Dialog } from '../../../shared/components/Dialog';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { drivenPoints, googleMapsParts, stopListText, WAYPOINTS_DESKTOP, WAYPOINTS_PHONE } from '../domain/shareRoute';

const ACTION =
  'flex min-h-10 min-w-16 cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors';
const PRIMARY = `${ACTION} bg-accent text-on-accent`;
const SECONDARY = `${ACTION} border border-line hover:bg-tint`;
/** How long a notice stays. */
const NOTICE_MS = 2500;

const ShareIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7">
    <path d="M10 12.5V3m0 0L6.5 6.5M10 3l3.5 3.5M5 10.5V16h10v-5.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** One thing that can be shared: what it is, and what can be done with it. */
const Option = ({ title, note, children }: { title: string; note: string; children: ReactNode }) => (
  <li className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted">{note}</span>
    </span>
    {children}
  </li>
);

/** One button that opens every way of taking the run elsewhere. */
export function SharePlan({ draft, plan }: { draft: DeliveryDraft; plan: DeliveryPlan }) {
  const [notice, setNotice] = useState('');
  const [phone, setPhone] = useState(false);
  useEffect(() => setPhone(window.matchMedia?.('(pointer: coarse)').matches ?? false), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const parts = googleMapsParts(drivenPoints(draft, plan), phone ? WAYPOINTS_PHONE : WAYPOINTS_DESKTOP);
  if (parts.length === 0) return null;

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice('Copying is blocked in this browser.');
    }
  };
  /** The share sheet where there is one, as on phones; otherwise the clipboard. */
  const send = async (title: string, url: string, copied: string) => {
    if (navigator.share) await navigator.share({ title, url }).catch(() => {});
    else await copy(url, copied);
  };
  const place = (visit: number) => (visit === 0 || visit > plan.visits.length ? 'start' : `stop ${visit}`);

  return (
    <Dialog
      title="Share route"
      buttonLabel="Share route"
      buttonClass="flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent"
      button={
        <>
          <ShareIcon />
          Share
        </>
      }
    >
      <ul className="flex flex-col gap-2">
        {parts.map((part, index) => (
          <Option
            key={part.url}
            title={parts.length > 1 ? `Google Maps, part ${index + 1}` : 'Google Maps'}
            note={
              parts.length > 1 ? `From ${place(part.from)} to ${place(part.to)}` : 'Driving directions in this order'
            }
          >
            <a
              className={PRIMARY}
              href={part.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open part ${index + 1} in Google Maps`}
            >
              Open
            </a>
            <button
              type="button"
              className={SECONDARY}
              aria-label={`Send Google Maps link, part ${index + 1}`}
              onClick={() => send('Delivery route in Google Maps', part.url, 'Google Maps link copied.')}
            >
              Send
            </button>
          </Option>
        ))}
        <Option title="This plan" note="Positions and options, no names">
          <button
            type="button"
            className={SECONDARY}
            aria-label="Send plan link"
            onClick={() => send('Delivery route', window.location.href, 'Plan link copied.')}
          >
            Send
          </button>
        </Option>
        <Option title="Stop list" note="Times, names and positions as text">
          <button
            type="button"
            className={SECONDARY}
            aria-label="Copy stop list"
            onClick={() => copy(stopListText(draft, plan), 'Stop list copied.')}
          >
            Copy
          </button>
        </Option>
      </ul>
      <p role="status" className="min-h-4 text-xs text-muted">
        {notice || 'Google Maps links give Google the stop positions, and it may choose other roads.'}
      </p>
    </Dialog>
  );
}
