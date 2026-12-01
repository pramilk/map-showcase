import type { ReactNode } from 'react';
import { RemoveButton } from '../../../shared/components/RemoveButton';
import { SaveToggle } from '../../../shared/components/SaveToggle';
import { StopMarker } from '../../../shared/components/StopMarker';
import { DragHandle } from './DragHandle';
import { PriorityToggle } from './PriorityToggle';
import { type RowTag, StopSummary } from './StopSummary';
import { REORDER_ROW, type ReorderHandle } from './useReorder';

interface Props {
  /** Stays with the stop as it moves in the list. */
  id: string;
  marker: string | number;
  name: string;
  /** The arrival time, once planned. */
  time?: string | undefined;
  tags: readonly RowTag[];
  open: boolean;
  onToggle: () => void;
  saved: boolean;
  onSave: () => void;
  priority: boolean;
  onPriority: () => void;
  removeLabel: string;
  onRemove: () => void;
  /** For dragging the row to another place. */
  reorder: ReorderHandle;
  /** Being dragged: it stands out from the rows making way for it. */
  lifted: boolean;
  /** Shown while open. */
  children: ReactNode;
}

/** One place in the list: what it is and when it is reached, its save and priority marks, and its options when opened. */
export function StopRow(props: Props) {
  const { id, marker, name, time, tags, open, onToggle, priority, onPriority, removeLabel, onRemove } = props;
  const { saved, onSave, reorder, lifted, children } = props;
  return (
    <li {...{ [REORDER_ROW]: id }} className={`stop-row flex flex-col py-0.5 ${lifted ? 'relative z-10' : ''}`}>
      {/* The lift is on this child, so it does not fight the sliding of the row. */}
      <div
        className={`flex items-center rounded-lg transition-[scale,box-shadow,background-color] duration-150 motion-reduce:transition-none ${priority ? 'ring-1 ring-priority/45 ring-inset' : ''} ${lifted ? 'scale-[1.03] bg-panel shadow-lg shadow-black/25 ring-1 ring-line' : priority ? 'bg-priority/10' : ''}`}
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
        <SaveToggle saved={saved} place={`stop ${marker}`} onToggle={onSave} />
        <PriorityToggle on={priority} stop={`stop ${marker}`} onToggle={onPriority} />
        <RemoveButton label={removeLabel} onClick={onRemove} narrow />
      </div>
      {open && children}
    </li>
  );
}
