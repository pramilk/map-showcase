import { useState } from 'react';
import { type ListedPlace, parseStopList } from '../domain/parseStopList';
import { FIELD } from './fieldStyles';

/** Adding many places at once, or one by typing it: the keyboard alternative to clicking the map. */
export function PasteStops({ disabled, onAdd }: { disabled: boolean; onAdd: (places: ListedPlace[]) => void }) {
  const [text, setText] = useState('');
  const [unread, setUnread] = useState<string[]>([]);

  const add = () => {
    const list = parseStopList(text);
    onAdd(list.places);
    setUnread(list.unread);
    setText(list.unread.join('\n'));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="paste" className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        Type or paste places
      </label>
      <textarea
        id="paste"
        rows={2}
        className={`${FIELD} resize-y py-2 tabular-nums`}
        placeholder="47.6062, -122.3321, Name (one per line)"
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-describedby={unread.length > 0 ? 'paste-error' : undefined}
      />
      {unread.length > 0 && (
        <p id="paste-error" role="alert" className="text-sm text-route">
          {unread.length === 1 ? 'This line was' : `These ${unread.length} lines were`} not read. Start each with
          latitude and longitude; street addresses are not looked up yet.
        </p>
      )}
      <button
        type="button"
        disabled={disabled || !text.trim()}
        className="min-h-10 self-start rounded-lg border border-line px-4 text-sm font-semibold transition-colors hover:bg-tint disabled:opacity-50"
        onClick={add}
      >
        Add
      </button>
    </div>
  );
}
