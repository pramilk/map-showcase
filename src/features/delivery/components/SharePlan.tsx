import { type ReactNode, useEffect, useState } from 'react';
import type { DeliveryDraft } from '../domain/DeliveryDraft';
import type { DeliveryPlan } from '../domain/DeliveryPlan';
import { drivenPoints, googleMapsParts, stopListText, WAYPOINTS_DESKTOP, WAYPOINTS_PHONE } from '../domain/shareRoute';

const ITEM =
  'flex min-h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-1 text-[0.7rem] leading-none font-semibold text-muted transition-colors hover:bg-panel hover:text-ink';
/** How long a notice stays. */
const NOTICE_MS = 2500;

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 20 20"
    aria-hidden="true"
    className="size-4.5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

/** Ways to take the run elsewhere, in one row: Google Maps (open or send), this plan's link, the list as text. */
export function SharePlan({ draft, plan }: { draft: DeliveryDraft; plan: DeliveryPlan }) {
  const [notice, setNotice] = useState('');
  const [phone, setPhone] = useState(false);
  const [chosen, setChosen] = useState(0);
  useEffect(() => setPhone(window.matchMedia?.('(pointer: coarse)').matches ?? false), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const parts = googleMapsParts(drivenPoints(draft, plan), phone ? WAYPOINTS_PHONE : WAYPOINTS_DESKTOP);
  const part = parts[chosen] ?? parts[0];
  if (!part) return null;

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
  const place = (visit: number) => (visit === 0 || visit > plan.visits.length ? 'start' : `${visit}`);

  return (
    <section aria-label="Share" className="flex flex-col gap-1">
      {parts.length > 1 && (
        <fieldset className="flex flex-wrap items-center gap-1 text-xs">
          <legend className="sr-only">Google Maps takes the run in parts</legend>
          <span className="mr-1 text-muted">Maps part:</span>
          {parts.map((each, index) => (
            <label
              key={each.url}
              className="flex min-h-8 cursor-pointer items-center rounded-md px-2 font-semibold tabular-nums has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="maps-part"
                className="sr-only"
                checked={each === part}
                onChange={() => setChosen(index)}
              />
              {place(each.from)}–{place(each.to)}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex gap-0.5 rounded-xl bg-tint p-1">
        <a className={ITEM} href={part.url} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps">
          <Icon>
            <path d="M10 18s5.5-5 5.5-9.5a5.500 5.5 0 0 0-11 0C4.500 13 10 18 10 18z" />
            <circle cx="10" cy="8.5" r="1.8" />
          </Icon>
          Open Maps
        </a>
        <button
          type="button"
          className={ITEM}
          aria-label="Send Google Maps link"
          onClick={() => send('Delivery route in Google Maps', part.url, 'Google Maps link copied.')}
        >
          <Icon>
            <path d="M17.500 2.5 9 11M17.500 2.5 12 17.500l-3-6.500-6.500-3z" />
          </Icon>
          Send Maps
        </button>
        <button
          type="button"
          className={ITEM}
          aria-label="Share plan link"
          onClick={() => send('Delivery route', window.location.href, 'Plan link copied. It holds no names.')}
        >
          <Icon>
            <path d="M8.500 11.5a3.200 3.2 0 0 0 4.600 0l2.700-2.700a3.200 3.2 0 0 0-4.600-4.600l-1 1M11.500 8.5a3.200 3.2 0 0 0-4.6 0l-2.7 2.7a3.200 3.2 0 0 0 4.6 4.6l1-1" />
          </Icon>
          Plan link
        </button>
        <button
          type="button"
          className={ITEM}
          aria-label="Copy stop list"
          onClick={() => copy(stopListText(draft, plan), 'Stop list copied.')}
        >
          <Icon>
            <path d="M7.500 5h9M7.500 10h9M7.500 15h9M3.500 5h.01M3.500 10h.01M3.500 15h.01" />
          </Icon>
          Stop list
        </button>
      </div>
      <p role="status" className="text-[0.7rem] text-muted">
        {notice || 'Maps links give Google the stop positions.'}
      </p>
    </section>
  );
}
