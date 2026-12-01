import { useState } from 'react';
import {
  GEO_OUTPUT_FORMAT_IDS,
  GEO_OUTPUT_FORMATS,
  type GeoOutputFormat,
  isGeoOutputFormat,
} from '../../../shared/geodata/geoWriters';

const PREVIEW_LENGTH = 20_000;
const BUTTON =
  'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-50';

function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

interface Props {
  format: GeoOutputFormat;
  written: { text: string; notes: string[] };
  onFormat: (format: GeoOutputFormat) => void;
}

/** The data written in another format, to copy or save. */
export function GeoExport({ format, written, onFormat }: Props) {
  const [copied, setCopied] = useState<string | null>(null);
  const { text, notes } = written;
  const { label, extension, mimeType } = GEO_OUTPUT_FORMATS[format];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Copied.');
    } catch {
      setCopied('This browser would not copy. Save the file instead.');
    }
  };

  return (
    <section aria-label="Convert" className="flex flex-col gap-2 text-sm">
      <label className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">Convert to</span>
        <select
          aria-label="Output format"
          className="min-h-11 rounded-xl border border-line bg-panel px-3 font-semibold"
          value={format}
          onChange={(event) => {
            setCopied(null);
            if (isGeoOutputFormat(event.target.value)) onFormat(event.target.value);
          }}
        >
          {GEO_OUTPUT_FORMAT_IDS.map((id) => (
            <option key={id} value={id}>
              {GEO_OUTPUT_FORMATS[id].label}
            </option>
          ))}
        </select>
      </label>
      {notes.map((note) => (
        <p key={note} className="text-muted">
          {note}
        </p>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={BUTTON} disabled={!text} onClick={copy}>
          Copy {label}
        </button>
        <button
          type="button"
          className={BUTTON}
          disabled={!text}
          onClick={() => download(text, `data.${extension}`, mimeType)}
        >
          Save .{extension}
        </button>
      </div>
      {copied && <p role="status">{copied}</p>}
      <details>
        <summary className="min-h-10 cursor-pointer font-medium text-muted">Show the {label}</summary>
        <pre className="max-h-56 overflow-auto rounded-lg bg-tint p-2.5 text-xs">
          {text
            ? `${text.slice(0, PREVIEW_LENGTH)}${text.length > PREVIEW_LENGTH ? '\n… shortened here; Copy and Save take it all.' : ''}`
            : `Nothing in this data can be written as ${label}.`}
        </pre>
      </details>
    </section>
  );
}
