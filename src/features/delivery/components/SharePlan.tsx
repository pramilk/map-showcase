import { useEffect, useState } from 'react';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { drivenPoints, googleMapsParts, stopListText, WAYPOINTS_DESKTOP, WAYPOINTS_PHONE } from '../domain/shareRoute';

const BUTTON =
  'flex min-h-11 items-center justify-center rounded-lg border border-line px-3 text-sm font-semibold transition-colors hover:bg-tint';
/** How long "Copied" stays. */
const NOTICE_MS = 2500;

/** Ways to take the run elsewhere: Google Maps, a link to this plan, or the list as text. */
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
  const shareLink = async () => {
    const url = window.location.href;
    // The share sheet where there is one, as on phones; otherwise the clipboard.
    if (navigator.share) await navigator.share({ title: 'Delivery route', url }).catch(() => {});
    else await copy(url, 'Link copied. It holds positions and options, not names.');
  };

  return (
    <section aria-label="Share" className="flex flex-col gap-2">
      {parts.map((part, index) => (
        <a
          key={part.url}
          className="flex min-h-11 items-center justify-center rounded-lg bg-accent px-3 text-sm font-semibold text-on-accent"
          href={part.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in Google Maps
          {parts.length > 1 &&
            `, part ${index + 1}: ${part.from === 0 ? 'start' : `stop ${part.from}`} to ${part.to > plan.visits.length ? 'start' : `stop ${part.to}`}`}
        </a>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={BUTTON} onClick={shareLink}>
          Share plan link
        </button>
        <button type="button" className={BUTTON} onClick={() => copy(stopListText(draft, plan), 'Stop list copied.')}>
          Copy stop list
        </button>
      </div>
      <p role="status" className="text-xs text-muted">
        {notice || 'Google Maps receives the stop positions when you open it, and may choose other roads.'}
      </p>
    </section>
  );
}
