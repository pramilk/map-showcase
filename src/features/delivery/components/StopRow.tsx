import type { ReactNode } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { StopMarker } from '../../../shared/components/StopMarker';
import { DragHandle } from './DragHandle';
import { PriorityToggle } from './PriorityToggle';
import { type RowTag, StopSummary } from './StopSummary';
import { REORDER_ROW, type ReorderHandle } from './useReorder';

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
  /** For dragging the row to another place. */
  reorder: ReorderHandle;
  /** Where a dragged row would land, relative to this one. */
  drop?: 'above' | 'below' | undefined;
  /** Shown while open. */
  children: ReactNode;
}

/** One place in the list: what it is and when it is reached, its priority flag, and its options when opened. */
export function StopRow(props: Props) {
  const { marker, name, time, tags, open, onToggle, priority, onPriority, removeLabel, onRemove, children } = props;
  const { reorder, drop } = props;
  return (
    <li
      {...{ [REORDER_ROW]: '' }}
      className={`stop-row flex flex-col border-y-2 ${drop === 'above' ? 'border-t-accent' : 'border-t-transparent'} ${drop === 'below' ? 'border-b-accent' : 'border-b-transparent'}`}
    >
      <div
        className={`flex items-center rounded-lg ${priority ? 'bg-priority/10 ring-1 ring-priority/45 ring-inset' : ''}`}
      >
        <DragHandle label={`Move stop ${marker}`} handlers={reorder} />
        <button
          type="button"
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pr-1 pl-0.5 text-left text-sm transition-colors hover:bg-tint"
          aria-expanded={open}
          title={open ? 'Close the options of this stop' : 'Times, order and other options'}
          onClick={onToggle}
        >
          <StopMarker label={marker} priority={priority} />
          <StopSummary
            name={name}
            tags={tags}
            time={time}
            trailing={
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
            }
          />
        </button>
        <PriorityToggle on={priority} stop={`stop ${marker}`} onToggle={onPriority} />
        <RemoveButton label={removeLabel} onClick={onRemove} narrow />
      </div>
      {open && children}
    </li>
  );
}
