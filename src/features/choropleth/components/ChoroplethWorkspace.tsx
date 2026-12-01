import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { PROJECTIONS, type ProjectionInfo, projectionById } from '../../../shared/projections/mapProjections';
import { savePng, saveSvg } from '../../../shared/svgmap/saveImage';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import type { CountryShape } from '../../../shared/world/worldCountries110m';
import {
  CHOROPLETH_EXAMPLE,
  CLASS_METHODS,
  type ClassMethod,
  exportChoroplethSvg,
  formatValue,
  frameLayout,
  guessColumns,
  joinTable,
  makeScale,
  PALETTES,
  paletteById,
  parseTable,
  renderChoropleth,
} from '../domain/choropleth';
import {
  type ChoroplethViewState,
  decodeChoroplethView,
  EMPTY_CHOROPLETH,
  encodeChoroplethView,
  MAX_CLASSES,
  MAX_LINKED_LENGTH,
  MIN_CLASSES,
} from '../domain/choroplethViewState';
import { ChoroplethLegend } from './ChoroplethLegend';

/** A table of countries is small; anything far larger is the wrong file. */
const MAX_FILE_BYTES = 2_000_000;
const MAX_PROBLEMS = 20;
const FIELD = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 text-sm';
const BUTTON =
  'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint disabled:opacity-40';

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is the child
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
      {label}
      {children}
    </label>
  );
}

export function ChoroplethWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<ChoroplethViewState>(
    EMPTY_CHOROPLETH,
    decodeChoroplethView,
    encodeChoroplethView,
  );
  const { text, method, classes, reverse, title } = state;
  const update = (change: Partial<ChoroplethViewState>) => setState((current) => ({ ...current, ...change }));
  const palette = paletteById(state.palette) ?? (PALETTES[0] as (typeof PALETTES)[number]);
  const projection = projectionById(state.projection) as ProjectionInfo;

  const [shapes, setShapes] = useState<readonly CountryShape[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    import('../../../shared/world/worldCountries110m').then(
      (module) => live && setShapes(module.WORLD_COUNTRIES),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  /** The columns chosen by hand; otherwise they are guessed. */
  const [columns, setColumns] = useState<{ country: number; value: number } | null>(null);
  const table = useMemo(() => (text.trim() ? parseTable(text) : null), [text]);
  const parsed = table?.ok ? table.value : null;
  const chosen = useMemo(() => parsed && (columns ?? guessColumns(parsed)), [parsed, columns]);
  const joined = useMemo(
    () => (parsed && chosen ? joinTable(parsed, chosen.country, chosen.value) : null),
    [parsed, chosen],
  );
  const values = joined?.values;
  const scale = useMemo(
    () => (values && values.size > 0 ? makeScale([...values.values()], { method, classes, palette, reverse }) : null),
    [values, method, classes, palette, reverse],
  );
  const map = useMemo(
    () =>
      shapes && scale && values
        ? renderChoropleth({ shapes, projection, values, scale, hideAntarctica: true, graticule: false })
        : null,
    [shapes, projection, values, scale],
  );
  const [pointed, setPointed] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = (next: string) => {
    setColumns(null);
    setProblem(null);
    update({ text: next });
  };
  const open = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) setProblem('That file is too large for a table of countries.');
    else load(await file.text().catch(() => ''));
  };
  const missing = map ? map.countries.filter((country) => country.value === null).length : 0;
  const legendTitle = parsed && chosen ? (parsed.headers[chosen.value] ?? 'Value').replaceAll('_', ' ') : 'Value';
  const save = async (kind: 'svg' | 'png') => {
    if (!map || !scale) return;
    setProblem(null);
    const svg = exportChoroplethSvg(map, scale, title, legendTitle, missing);
    const [, , width, height] = frameLayout(map, title).viewBox;
    try {
      if (kind === 'svg') saveSvg(svg, 'choropleth-map');
      else await savePng(svg, 'choropleth-map', Math.round(width), Math.round(height));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  const problems = joined
    ? [
        ...joined.unmatched.map(({ row, text }) => `Row ${row}: no country called “${text}”.`),
        ...joined.invalid.map(({ row, text }) => `Row ${row}: “${text}” is not a number.`),
        ...joined.duplicates.map(({ row, text }) => `Row ${row}: ${text} appears again; the first value is used.`),
      ]
    : [];
  const span = scale ? scale.max - scale.min : 0;

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={text !== ''}>{children}</div>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-accent px-3 text-sm font-semibold text-on-accent has-focus-visible:outline-2">
                Open a CSV
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  className="sr-only"
                  onChange={(event) => {
                    void open(event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
              <button type="button" className={BUTTON} disabled={!ready} onClick={() => load(CHOROPLETH_EXAMPLE)}>
                Load an example
              </button>
            </div>
            <textarea
              aria-label="Countries and values"
              rows={5}
              spellCheck={false}
              disabled={!ready}
              className="w-full rounded-xl border border-line bg-panel px-3 py-2 font-mono text-xs"
              placeholder={'country,value\nFrance,68\nJapan,124'}
              value={text}
              onChange={(event) => update({ text: event.target.value })}
            />
            {table && !table.ok && (
              <p role="alert" className="text-sm text-route">
                {table.error}
              </p>
            )}
            {joined && (
              <p role="status" className="text-sm font-semibold">
                {joined.values.size} countries matched
                {problems.length > 0 && <span className="text-route">, {problems.length} rows with a problem</span>}
              </p>
            )}
            {problems.length > 0 && (
              <details className="text-xs">
                <summary className="min-h-8 cursor-pointer font-medium text-muted">Show the problems</summary>
                <ul className="max-h-40 overflow-y-auto">
                  {problems.slice(0, MAX_PROBLEMS).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </details>
            )}
            {parsed && chosen && parsed.headers.length > 2 && (
              <div className="grid grid-cols-2 gap-2">
                {(['country', 'value'] as const).map((which) => (
                  <Choice key={which} label={which === 'country' ? 'Country column' : 'Value column'}>
                    <select
                      className={FIELD}
                      value={chosen[which]}
                      onChange={(event) => setColumns({ ...chosen, [which]: Number(event.target.value) })}
                    >
                      {parsed.headers.map((header, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: columns are known by their place
                        <option key={index} value={index}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </Choice>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Choice label="Group by">
                <select
                  className={FIELD}
                  disabled={!ready}
                  title={CLASS_METHODS[method].hint}
                  value={method}
                  onChange={(event) => update({ method: event.target.value as ClassMethod })}
                >
                  {Object.entries(CLASS_METHODS).map(([id, { label }]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </Choice>
              <Choice label="Classes">
                <select
                  className={FIELD}
                  disabled={!ready || method === 'continuous'}
                  value={classes}
                  onChange={(event) => update({ classes: Number(event.target.value) })}
                >
                  {Array.from({ length: MAX_CLASSES - MIN_CLASSES + 1 }, (_, i) => i + MIN_CLASSES).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Choice>
              <Choice label="Colours">
                <select
                  className={FIELD}
                  disabled={!ready}
                  value={palette.id}
                  onChange={(event) => update({ palette: event.target.value })}
                >
                  {PALETTES.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </Choice>
              <Choice label="Projection">
                <select
                  className={FIELD}
                  disabled={!ready}
                  value={projection.id}
                  onChange={(event) => update({ projection: event.target.value })}
                >
                  {PROJECTIONS.filter((p) => p.family !== 'Conic' && p.family !== 'Azimuthal').map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </Choice>
            </div>
            <p className="text-xs text-muted">{CLASS_METHODS[method].hint}</p>
            <label className="flex min-h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4.5 accent-accent"
                disabled={!ready}
                checked={reverse}
                onChange={(event) => update({ reverse: event.target.checked })}
              />
              Reverse the colours
            </label>
            <input
              aria-label="Map title"
              placeholder="Map title"
              disabled={!ready}
              className={FIELD}
              maxLength={120}
              value={title}
              onChange={(event) => update({ title: event.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={BUTTON} disabled={!map} onClick={() => save('svg')}>
                Save SVG
              </button>
              <button type="button" className={BUTTON} disabled={!map} onClick={() => save('png')}>
                Save PNG
              </button>
            </div>
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
            {failed && (
              <p role="alert" className="text-sm text-route">
                The country outlines could not be loaded. Reload the page to try again.
              </p>
            )}
            <p className="text-xs text-muted">
              Your data stays in your browser.
              {text.length > MAX_LINKED_LENGTH && ' It is too long to be part of the page link.'}
            </p>
          </div>
        </>
      }
      map={
        <div className="flex flex-col gap-3 p-4 md:h-full md:overflow-y-auto md:pl-[24.5rem]">
          {map && scale ? (
            <>
              <h2 className="font-display text-lg font-bold">{title || legendTitle}</h2>
              <p className="min-h-5 text-sm text-muted tabular-nums">
                {pointed ?? 'Point at a country for its value.'}
              </p>
              <svg
                viewBox={map.viewBox.join(' ')}
                role="img"
                aria-label="World map coloured by value"
                className="w-full"
              >
                <path d={map.sphere} className="fill-panel stroke-line" strokeWidth="1" />
                {map.countries.map(({ id, name, d, value, fill }) => (
                  <path
                    key={id}
                    d={d}
                    fill={fill ?? undefined}
                    className={`stroke-white hover:stroke-ink dark:stroke-[#14231e] ${fill ? '' : 'fill-[#d9dfdc] dark:fill-[#33403a]'}`}
                    strokeWidth="0.6"
                    onPointerEnter={() =>
                      setPointed(`${name}: ${value === null ? 'no value' : formatValue(value, span)}`)
                    }
                    onPointerLeave={() => setPointed(null)}
                  >
                    <title>{`${name}: ${value === null ? 'no value' : formatValue(value, span)}`}</title>
                  </path>
                ))}
              </svg>
              <ChoroplethLegend scale={scale} missing={missing} />
            </>
          ) : (
            <p className="rounded-xl bg-tint px-4 py-8 text-center text-sm text-muted">
              Paste a table of countries and values, open a CSV, or load the example to draw a map.
            </p>
          )}
        </div>
      }
    />
  );
}
