import type { ReactNode } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { StopMarker } from '../../../shared/components/StopMarker';
import { PriorityToggle } from './PriorityToggle';
import { type RowTag, StopSummary } from './StopSummary';

interface Props {
  marker: string | number;
  name: string;
  /** The arrival time, once planned. */
  time?: string | undefined;
  tags: readonly RowTag[];
  open: boolean;
  onToggle: () => void;
  priority: boolean;
  onPriority: () => void;
  removeLabel: string;
  onRemove: () => void;
  /** Shown while open. */
  children: ReactNode;
}

/** One place in the list: what it is and when it is reached, its priority flag, and its options when opened. */
export function StopRow(props: Props) {
  const { marker, name, time, tags, open, onToggle, priority, onPriority, removeLabel, onRemove, children } = props;
  return (
    <li className="flex flex-col">
      <div
        className={`flex items-center rounded-lg ${priority ? 'bg-priority/10 ring-1 ring-priority/45 ring-inset' : ''}`}
      >
        <button
          type="button"
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 pr-1 pl-1 text-left text-sm transition-colors hover:bg-tint"
          aria-expanded={open}
          title={open ? 'Close the options of this stop' : 'Times, order and other options'}
          onClick={onToggle}
        >
          <StopMarker label={marker} priority={priority} />
          <StopSummary name={name} tags={tags} time={time} />
          <svg
            viewBox="0 0 12 12"
            aria-hidden="true"
            className={`size-3 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            stroke="currentColor"
            strokeWidth="1.8"
            fill="none"
          >
            <path d="M2 4.5l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <PriorityToggle on={priority} stop={`stop ${marker}`} onToggle={onPriority} />
        <RemoveButton label={removeLabel} onClick={onRemove} />
      </div>
      {open && children}
    </li>
  );
}
