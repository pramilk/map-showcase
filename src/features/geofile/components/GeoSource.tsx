import { type DragEvent, useState } from 'react';
import { GEO_EXAMPLES } from '../../../shared/geodata/geoExamples';
import type { GeoFormat } from '../../../shared/geodata/geoReaders';
import { GEO_FORMAT_LABELS, GEO_FORMATS, isGeoFormat, MAX_INPUT_LENGTH } from '../../../shared/geodata/geoReaders';

/** Longer text is not put in the box, which would make typing and scrolling crawl. */
const MAX_SHOWN_LENGTH = 200_000;
const FILE_TYPES = '.geojson,.json,.kml,.gpx,.wkt,.csv,.txt';

interface Props {
  text: string;
  format: GeoFormat | 'auto';
  onText: (text: string) => void;
  /** A whole new input: a file or an example, to be shown as written. */
  onLoad: (text: string) => void;
  onFormat: (format: GeoFormat | 'auto') => void;
  /** Shown as one line, when what was loaded needs no editing. */
  folded: boolean;
  onUnfold: () => void;
}

const FIELD = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 text-sm';

/** Where the data comes from: typed or pasted, a file chosen or dropped, or an example. */
export function GeoSource({ text, format, onText, onLoad, onFormat, folded, onUnfold }: Props) {
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    // A character takes at least a byte, so this refuses nothing that could be read.
    if (file.size > MAX_INPUT_LENGTH) {
      setProblem(`That file is larger than ${MAX_INPUT_LENGTH / 1_000_000} MB.`);
      return;
    }
    setProblem(null);
    try {
      onLoad(await file.text());
    } catch {
      setProblem('That file could not be opened.');
    }
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void open(event.dataTransfer.files[0]);
  };

  return (
    <section
      aria-label="Data"
      className={`flex flex-col gap-2 rounded-xl ${dragging ? 'outline-2 outline-offset-4 outline-accent outline-dashed' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
    >
      {folded && (
        <button
          type="button"
          className="min-h-10 cursor-pointer self-start text-sm font-semibold text-accent underline underline-offset-4"
          onClick={onUnfold}
        >
          Change or edit the data
        </button>
      )}
      {!folded && (
        <>
          <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-accent px-4 font-semibold text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
            Open a file
            <input
              type="file"
              accept={FILE_TYPES}
              className="sr-only"
              onChange={(event) => {
                void open(event.target.files?.[0]);
                // So the same file can be opened again after editing it.
                event.target.value = '';
              }}
            />
          </label>
          {text.length > MAX_SHOWN_LENGTH ? (
            <p className="rounded-xl bg-tint px-3 py-2.5 text-sm text-muted">
              {(text.length / 1_000_000).toFixed(1)} million characters loaded. Too long to show here.
            </p>
          ) : (
            <textarea
              aria-label="GeoJSON, KML, GPX, WKT, CSV or polyline"
              rows={5}
              spellCheck={false}
              autoComplete="off"
              className="w-full resize-y rounded-xl border border-line bg-panel px-3 py-2.5 font-mono text-xs outline-none focus:border-accent"
              placeholder="…or paste GeoJSON, KML, GPX, WKT, CSV with coordinates or an encoded polyline. Files can be dropped here."
              value={text}
              onChange={(event) => onText(event.target.value)}
            />
          )}
          {problem && (
            <p role="alert" className="text-sm text-route">
              {problem}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Example to load"
              className={FIELD}
              value=""
              onChange={(event) => {
                const example = GEO_EXAMPLES.find((candidate) => candidate.id === event.target.value);
                if (example) onLoad(example.text);
              }}
            >
              <option value="" disabled>
                Examples…
              </option>
              {GEO_EXAMPLES.map((example) => (
                <option key={example.id} value={example.id}>
                  {example.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Input format"
              className={FIELD}
              value={format}
              onChange={(event) => onFormat(isGeoFormat(event.target.value) ? event.target.value : 'auto')}
            >
              <option value="auto">Detect format</option>
              {GEO_FORMATS.map((id) => (
                <option key={id} value={id}>
                  {GEO_FORMAT_LABELS[id]}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {folded && problem && (
        <p role="alert" className="text-sm text-route">
          {problem}
        </p>
      )}
    </section>
  );
}
