import { type ReactNode, useState } from 'react';
import { type ListedPlace, parseStopList } from '../domain/parseStopList';

const MAX_ROWS = 5;

interface Props {
  disabled: boolean;
  onAdd: (places: ListedPlace[]) => void;
  /** Sits beside the Add button: the other way of adding places. */
  children?: ReactNode;
}

/**
 * One line to type a place, which grows when a list is pasted into it: the keyboard alternative to clicking the map.
 * Enter adds; Shift+Enter starts a new line.
 */
export function PasteStops({ disabled, onAdd, children }: Props) {
  const [text, setText] = useState('');
  const [unread, setUnread] = useState<string[]>([]);

  const add = () => {
    if (disabled || !text.trim()) return;
    const list = parseStopList(text);
    onAdd(list.places);
    setUnread(list.unread);
    setText(list.unread.join('\n'));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 items-start rounded-xl border border-line bg-panel p-0.5 focus-within:border-accent">
          <label htmlFor="paste" className="sr-only">
            Type or paste places
          </label>
          <textarea
            id="paste"
            rows={Math.min(MAX_ROWS, text.split('\n').length)}
            className="min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-sm tabular-nums outline-none"
            placeholder="lat, lon, name"
            title="Type or paste places: latitude, longitude and an optional name, one per line"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) return;
              event.preventDefault();
              add();
            }}
            aria-describedby={unread.length > 0 ? 'paste-error' : undefined}
          />
          <button
            type="button"
            disabled={disabled || !text.trim()}
            className="min-h-10 cursor-pointer rounded-lg bg-tint px-3 text-sm font-semibold disabled:cursor-default disabled:opacity-50"
            onClick={add}
          >
            Add
          </button>
        </div>
        {children}
      </div>
      {unread.length > 0 && (
        <p id="paste-error" role="alert" className="text-sm text-route">
          {unread.length === 1 ? 'This line was' : `These ${unread.length} lines were`} not read. Start each with
          latitude and longitude; street addresses are not looked up yet.
        </p>
      )}
    </div>
  );
}
