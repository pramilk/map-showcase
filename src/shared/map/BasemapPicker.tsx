import { useEffect, useId, useRef, useState } from 'react';
import { BasemapSwatch } from './BasemapSwatch';
import { BASEMAPS, type BasemapId, isBasemapId } from './basemaps';

interface Props {
  value: BasemapId;
  onChange: (value: BasemapId) => void;
}

/**
 * The map style control that sits under the zoom buttons. It stays open while styles are compared, and folds away
 * on Escape or a click elsewhere.
 */
export function BasemapPicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      const escapePressed = event instanceof KeyboardEvent && event.key === 'Escape';
      const outside = event.type === 'pointerdown' && !card.current?.contains(event.target as Node);
      if (escapePressed || outside) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [open]);

  return (
    <div ref={card} className="flex flex-col items-end rounded-lg bg-white text-[#16202e] shadow-md">
      <button
        type="button"
        className="flex size-11 items-center justify-center"
        aria-label="Map style"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor">
          <path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <fieldset id={listId} className="flex flex-col px-2 pb-2">
          <legend className="sr-only">Map style</legend>
          {Object.entries(BASEMAPS).map(([id, basemap]) => (
            <label
              key={id}
              className="flex min-h-11 cursor-pointer items-center gap-2 text-sm has-checked:font-semibold"
            >
              <input
                type="radio"
                name={listId}
                className="peer sr-only"
                checked={value === id}
                onChange={() => {
                  if (isBasemapId(id)) onChange(id);
                }}
              />
              <span className="rounded outline-[#1558d6] outline-offset-1 peer-checked:outline-2">
                <BasemapSwatch id={id as BasemapId} />
              </span>
              <span className="peer-focus-visible:underline">{basemap.label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
