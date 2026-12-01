import { type KeyboardEvent, type ReactNode, useId, useState } from 'react';

export interface GeoTab {
  label: string;
  content: ReactNode;
  /** A count to draw the eye, such as of problems. */
  badge?: number;
}

/** One thing at a time in the narrow panel: tabs, moved between by click or arrow keys. */
export function GeoTabs({ tabs }: { tabs: readonly GeoTab[] }) {
  const [chosen, setChosen] = useState(0);
  const id = useId();
  const current = tabs[chosen] ? chosen : 0;

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (current + step + tabs.length) % tabs.length;
    setChosen(next);
    event.currentTarget.querySelectorAll('button')[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" className="flex rounded-xl bg-tint p-1" onKeyDown={move}>
        {tabs.map(({ label, badge }, index) => (
          <button
            key={label}
            type="button"
            role="tab"
            id={`${id}-tab-${index}`}
            aria-selected={index === current}
            aria-controls={`${id}-panel`}
            tabIndex={index === current ? 0 : -1}
            className="flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-muted aria-selected:bg-panel aria-selected:text-ink aria-selected:shadow-sm"
            onClick={() => setChosen(index)}
          >
            {label}
            {Boolean(badge) && (
              <span className="min-w-5 rounded-full bg-route px-1.5 text-xs text-white tabular-nums">{badge}</span>
            )}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${current}`}>
        {tabs[current]?.content}
      </div>
    </div>
  );
}
