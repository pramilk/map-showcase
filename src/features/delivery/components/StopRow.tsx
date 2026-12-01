import type { ReactNode } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { StopMarker } from '../../../shared/components/StopMarker';

export interface RowTag {
  text: string;
  /** Draws attention: late, or not on the route. */
  warning?: boolean;
}

interface Props {
  marker: string | number;
  name: string;
  /** The arrival time, once planned. */
  time?: string | undefined;
  tags: readonly RowTag[];
  open: boolean;
  onToggle: () => void;
  removeLabel: string;
  onRemove: () => void;
  /** Shown while open. */
  children: ReactNode;
}

/** One place in the list: what it is and when it is reached, opening to its rules. */
export function StopRow({ marker, name, time, tags, open, onToggle, removeLabel, onRemove, children }: Props) {
  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg py-1.5 pr-2 text-left text-sm transition-colors hover:bg-tint"
          aria-expanded={open}
          onClick={onToggle}
        >
          <StopMarker label={marker} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{name}</span>
            {tags.length > 0 && (
              <span className="flex flex-wrap gap-x-2 text-xs text-muted tabular-nums">
                {tags.map((tag) => (
                  <span key={tag.text} className={tag.warning ? 'font-semibold text-route' : undefined}>
                    {tag.text}
                  </span>
                ))}
              </span>
            )}
          </span>
          {time && <span className="shrink-0 font-semibold tabular-nums">{time}</span>}
        </button>
        <RemoveButton label={removeLabel} onClick={onRemove} />
      </div>
      {open && children}
    </li>
  );
}
