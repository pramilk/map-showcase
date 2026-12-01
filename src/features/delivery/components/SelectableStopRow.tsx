import { StopMarker } from '../../../shared/components/StopMarker';
import { CHECKBOX } from './fieldStyles';
import { type RowTag, StopSummary } from './StopSummary';

interface Props {
  marker: string | number;
  name: string;
  time?: string | undefined;
  tags: readonly RowTag[];
  selected: boolean;
  onSelect: (selected: boolean) => void;
}

/** A stop's row while several are being chosen: the whole row ticks it. */
export function SelectableStopRow({ marker, name, time, tags, selected, onSelect }: Props) {
  return (
    <li>
      <label
        className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm ${selected ? 'bg-tint' : 'hover:bg-tint'}`}
      >
        <input
          type="checkbox"
          className={CHECKBOX}
          checked={selected}
          onChange={(event) => onSelect(event.target.checked)}
        />
        <StopMarker label={marker} priority={tags.some((tag) => tag.priority)} />
        <StopSummary name={name} tags={tags} time={time} />
      </label>
    </li>
  );
}
