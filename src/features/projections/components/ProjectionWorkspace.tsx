import type { MultiPolygon } from 'geojson';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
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

const FIELD = 'min-h-11 w-full rounded-xl border border-line bg-panel px-3 text-sm';
const BUTTON =
  'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint disabled:opacity-40';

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

  const facts: [string, string][] = [
    ['Keeps', info.preserves],
    ['From', info.origin],
    ['Good for', info.goodFor],
    ['Watch out', info.watchOut],
    ['PROJ', info.proj(centre[0], centre[1])],
    ...(info.code ? [['Code', info.code] as [string, string]] : []),
  ];

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={id !== EMPTY_PROJECTION.id || compare !== null}>{children}</div>
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              Projection
              <select
                disabled={!ready}
                aria-label="Projection"
                className={FIELD}
                value={id}
                onChange={(e) => update({ id: e.target.value })}
              >
                <Choices />
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              Compare with
              <select
                disabled={!ready}
                aria-label="Compare with"
                className={FIELD}
                value={compare ?? ''}
                onChange={(e) => update({ compare: e.target.value || null })}
              >
                <option value="">Nothing</option>
                <Choices />
              </select>
            </label>
            <div className="flex flex-col text-sm">
              <label className="flex min-h-10 items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!ready}
                  className="size-4.5 accent-accent"
                  checked={tissot}
                  onChange={(e) => update({ tissot: e.target.checked })}
                />
                Equal circles, to show the distortion
              </label>
              <label className="flex min-h-10 items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!ready}
                  className="size-4.5 accent-accent"
                  checked={graticule}
                  onChange={(e) => update({ graticule: e.target.checked })}
                />
                Grid lines every 15°
              </label>
            </div>
            <dl className="text-sm">
              {facts.map(([label, value]) => (
                <div key={label} className="border-b border-line py-1.5 last:border-b-0">
                  <dt className="text-xs font-semibold text-muted">{label}</dt>
                  <dd className={`break-words ${label === 'PROJ' ? 'font-mono text-xs' : ''}`}>{value}</dd>
                </div>
              ))}
            </dl>
            <details className="text-sm">
              <summary className="min-h-10 cursor-pointer font-medium text-muted">Draw your own data on it</summary>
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
            </details>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" className={BUTTON} disabled={!land} onClick={() => save('svg')}>
                Save SVG
              </button>
              <button type="button" className={BUTTON} disabled={!land} onClick={() => save('png')}>
                Save PNG
              </button>
              <button type="button" className={BUTTON} disabled={!ready} onClick={copy}>
                Copy d3
              </button>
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
