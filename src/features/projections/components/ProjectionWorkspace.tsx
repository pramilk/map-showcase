import type { MultiPolygon } from 'geojson';
import { type ComponentProps, type ReactNode, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import type { FeatureCollection } from '../../../shared/geodata/geoGeometry';
import { readGeoInput } from '../../../shared/geodata/geoReaders';
import {
  d3Snippet,
  exportProjectionSvg,
  landMultiPolygon,
  PROJECTION_FAMILIES,
  PROJECTIONS,
  type ProjectionInfo,
  projectionById,
  renderProjection,
} from '../../../shared/projections/mapProjections';
import { savePng, saveSvg } from '../../../shared/svgmap/saveImage';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import {
  decodeProjectionView,
  EMPTY_PROJECTION,
  encodeProjectionView,
  type ProjectionViewState,
} from '../domain/projectionViewState';
import { ProjectionMap } from './ProjectionMap';

const FIELD =
  'min-h-12 w-full cursor-pointer appearance-none rounded-xl border border-line bg-panel pr-10 pl-3.5 text-sm font-semibold text-ink shadow-sm hover:border-ink/30 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default';
const LABEL = 'text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase';
const BUTTON =
  'flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line px-2 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-40';
const TOGGLE =
  'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm has-checked:border-accent has-checked:bg-accent/8 has-focus-visible:outline-2 has-focus-visible:outline-accent';

/** A small line drawing, in the colour of the text. */
function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="size-4.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  chevron: 'M6 8l4 4 4-4',
  swap: 'M6 3v14M3 6l3-3 3 3M14 17V3M11 14l3 3 3-3',
  circles: 'M5 7a2.5 2.5 0 1 0 0 .01M15 7a2.5 2.5 0 1 0 0 .01M5 15a2 3 0 1 0 0 .01M15 15a3 2 0 1 0 0 .01',
  grid: 'M3 7h14M3 13h14M7 3v14M13 3v14',
  image: 'M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4',
  vector: 'M4 16L10 4l6 12M6.5 11h7',
  code: 'M7 6l-4 4 4 4M13 6l4 4-4 4',
  check: 'M4 10l4 4 8-8',
  warn: 'M10 3l8 14H2zM10 8v4M10 14.5v.01',
};

/** A select drawn as a field of the page, with its own arrow. */
function Picker({ label, children, ...props }: ComponentProps<'select'> & { label: string }) {
  return (
    <div className="relative">
      <select aria-label={label} className={FIELD} {...props}>
        {children}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">
        <Icon d={ICONS.chevron} />
      </span>
    </div>
  );
}

function Choices() {
  return PROJECTION_FAMILIES.map((family) => (
    <optgroup key={family} label={family}>
      {PROJECTIONS.filter((projection) => projection.family === family).map((projection) => (
        <option key={projection.id} value={projection.id}>
          {projection.name}
        </option>
      ))}
    </optgroup>
  ));
}

export function ProjectionWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<ProjectionViewState>(
    EMPTY_PROJECTION,
    decodeProjectionView,
    encodeProjectionView,
  );
  const { id, compare, centre, tissot, graticule } = state;
  const info = projectionById(id) as ProjectionInfo;
  const other = compare ? projectionById(compare) : undefined;
  const update = (change: Partial<ProjectionViewState>) => setState((current) => ({ ...current, ...change }));

  const [land, setLand] = useState<MultiPolygon | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    import('../../../shared/world/worldLand110m').then(
      (module) => live && setLand(landMultiPolygon(module.WORLD_LAND)),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const [text, setText] = useState('');
  const read = useMemo(() => (text.trim() ? readGeoInput(text) : null), [text]);
  const data: FeatureCollection | null = read?.ok ? read.value.collection : null;
  const [note, setNote] = useState<string | null>(null);

  const maps = {
    centre,
    tissot,
    graticule,
    land,
    data,
    onCentre: (next: [number, number]) => update({ centre: next }),
  };

  const save = async (kind: 'svg' | 'png') => {
    setNote(null);
    const map = renderProjection({
      projection: info,
      centre,
      layers: { land: true, graticule, tissot },
      land,
      overlay: data,
    });
    const svg = exportProjectionSvg(map, `World map, ${info.name} projection`);
    try {
      if (kind === 'svg') saveSvg(svg, info.id);
      else await savePng(svg, info.id, map.width, Math.round(map.height));
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d3Snippet(info, centre));
      setNote('Code copied.');
    } catch {
      setNote('This browser would not copy.');
    }
  };

  // "Conformal — local angles and shapes": the property, then what it means.
  const [keeps, keepsMeaning] = info.preserves.split(' — ');

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={id !== EMPTY_PROJECTION.id || compare !== null}>{children}</div>
          <div className="flex flex-col gap-5 border-t border-line pt-5">
            {/* The two projections, one above the other, with a button to change them round. */}
            <div className="flex flex-col gap-2">
              <span className={LABEL}>Projection</span>
              <Picker label="Projection" disabled={!ready} value={id} onChange={(e) => update({ id: e.target.value })}>
                <Choices />
              </Picker>
              <div className="flex items-center justify-between pt-1">
                <span className={LABEL}>Compare with</span>
                <button
                  type="button"
                  className="flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-tint hover:text-ink disabled:invisible"
                  disabled={!ready || !compare}
                  onClick={() => compare && update({ id: compare, compare: id })}
                >
                  <Icon d={ICONS.swap} />
                  Swap
                </button>
              </div>
              <Picker
                label="Compare with"
                disabled={!ready}
                value={compare ?? ''}
                onChange={(e) => update({ compare: e.target.value || null })}
              >
                <option value="">Nothing</option>
                <Choices />
              </Picker>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className={TOGGLE}>
                <input
                  type="checkbox"
                  disabled={!ready}
                  className="sr-only"
                  checked={tissot}
                  onChange={(e) => update({ tissot: e.target.checked })}
                />
                <Icon d={ICONS.circles} />
                <span className="leading-tight">
                  Equal circles<span className="sr-only">, to show the distortion</span>
                  <span aria-hidden="true" className="block text-[0.7rem] text-muted">
                    show the distortion
                  </span>
                </span>
              </label>
              <label className={TOGGLE}>
                <input
                  type="checkbox"
                  disabled={!ready}
                  className="sr-only"
                  checked={graticule}
                  onChange={(e) => update({ graticule: e.target.checked })}
                />
                <Icon d={ICONS.grid} />
                <span className="leading-tight">
                  Grid lines<span className="sr-only"> every 15°</span>
                  <span aria-hidden="true" className="block text-[0.7rem] text-muted">
                    every 15°
                  </span>
                </span>
              </label>
            </div>

            {/* The projection's profile: what it is, who made it, what it keeps, and when to use it. */}
            <article
              aria-label={`About the ${info.name} projection`}
              className="flex flex-col gap-3 rounded-2xl bg-tint p-4"
            >
              <header className="flex flex-col gap-1">
                <span className={LABEL}>{info.family}</span>
                <h2 className="font-display text-xl leading-tight font-bold tracking-tight">{info.name}</h2>
                <p className="text-xs text-muted">{info.origin}</p>
              </header>
              <div className="flex flex-col gap-1">
                <span className="self-start rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">
                  Keeps: {keeps}
                </span>
                {keepsMeaning && <span className="text-xs text-muted">{keepsMeaning}</span>}
              </div>
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex gap-2.5">
                  <span className="mt-0.5 text-accent">
                    <Icon d={ICONS.check} />
                  </span>
                  <div>
                    <dt className="text-xs font-semibold">Good for</dt>
                    <dd className="text-muted">{info.goodFor}</dd>
                  </div>
                </div>
                <div className="flex gap-2.5">
                  <span className="mt-0.5 text-route">
                    <Icon d={ICONS.warn} />
                  </span>
                  <div>
                    <dt className="text-xs font-semibold">Watch out</dt>
                    <dd className="text-muted">{info.watchOut}</dd>
                  </div>
                </div>
              </dl>
              <div className="flex flex-col gap-1.5 rounded-xl bg-panel p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={LABEL}>PROJ</span>
                  {info.code && (
                    <span className="rounded-md border border-line px-1.5 py-0.5 font-mono text-[0.7rem] text-muted">
                      {info.code}
                    </span>
                  )}
                </div>
                <code className="font-mono text-xs leading-relaxed break-words">{info.proj(centre[0], centre[1])}</code>
              </div>
            </article>

            <details className="group rounded-2xl border border-line text-sm">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 font-semibold">
                Draw your own data on it
                <span className="text-muted transition-transform group-open:rotate-180">
                  <Icon d={ICONS.chevron} />
                </span>
              </summary>
              <div className="flex flex-col gap-2 px-4 pb-4">
                <textarea
                  aria-label="GeoJSON, KML, GPX, WKT or CSV to draw"
                  rows={4}
                  spellCheck={false}
                  className="w-full rounded-xl border border-line bg-panel px-3 py-2 font-mono text-xs"
                  placeholder="Paste GeoJSON, KML, GPX, WKT or CSV"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                {read && !read.ok && (
                  <p role="alert" className="text-route">
                    {read.error}
                  </p>
                )}
              </div>
            </details>

            <div className="flex flex-col gap-2">
              <span className={LABEL}>Take it with you</span>
              <div className="grid grid-cols-3 gap-2">
                <button type="button" className={BUTTON} disabled={!land} onClick={() => save('svg')}>
                  <Icon d={ICONS.vector} />
                  <span className="sr-only">Save </span>SVG
                </button>
                <button type="button" className={BUTTON} disabled={!land} onClick={() => save('png')}>
                  <Icon d={ICONS.image} />
                  <span className="sr-only">Save </span>PNG
                </button>
                <button type="button" className={BUTTON} disabled={!ready} onClick={copy}>
                  <Icon d={ICONS.code} />
                  <span>
                    <span className="sr-only">Copy </span>d3<span aria-hidden="true"> code</span>
                  </span>
                </button>
              </div>
            </div>
            {note && (
              <p role="status" className="text-xs text-muted">
                {note}
              </p>
            )}
            {failed && (
              <p role="alert" className="text-sm text-route">
                The coastlines could not be loaded. Reload the page to try again.
              </p>
            )}
          </div>
        </>
      }
      map={
        <div className="flex flex-col gap-4 p-4 md:h-full md:overflow-y-auto md:pl-[24.5rem]">
          <ProjectionMap info={info} {...maps} />
          {other && <ProjectionMap info={other} {...maps} />}
          <p className="text-xs text-muted">
            Drag a map to turn it. Point at it to read how much it stretches areas and bends angles there.
          </p>
        </div>
      }
    />
  );
}
