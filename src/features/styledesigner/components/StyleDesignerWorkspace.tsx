import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import type { LatLon } from '../../../shared/geo/LatLon';
import { MapCanvas } from '../../../shared/map/MapCanvas';
import type { MapFeatureHit, MapSurface } from '../../../shared/map/MapSurface';
import { useMapInteraction } from '../../../shared/map/useMapInteraction';
import { DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { useDistanceUnit } from '../../../shared/settings/useDistanceUnit';
import { saveText } from '../../../shared/svgmap/saveImage';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import { colorText, readableOn, toHex } from '../domain/colors';
import { labelContrast } from '../domain/contrast';
import { type DesignerViewState, decodeDesignerView, EMPTY_DESIGNER, encodeDesignerView } from '../domain/designState';
import { PALETTES } from '../domain/palettes';
import {
  applyDesign,
  BASE_LABELS,
  BASES,
  type BaseId,
  COLOR_GROUP_LABELS,
  COLOR_GROUPS,
  type ColorGroup,
  colorGroupOf,
  type Design,
  type EditChange,
  EMPTY_DESIGN,
  GROUP_LABELS,
  groupColor,
  groupOf,
  HIDEABLE,
  isUntouched,
  type LayerEdit,
} from '../domain/styleModel';
import { loadBaseStyle, readStyleFile, type StyleLoader } from '../services/baseStyles';
import { LayerCard } from './LayerCard';

const SECTION = 'flex flex-col gap-2.5 border-t border-line pt-4';
const HEADING = 'text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase';
const BUTTON =
  'min-h-10 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-50';
const MAX_CARDS = 8;
const noop = () => undefined;

interface Props {
  children: ReactNode;
  /** Gets a base style; tests give their own, as they have no network. */
  load?: StyleLoader;
}

interface Inspected {
  point: LatLon;
  hits: MapFeatureHit[];
}

export function StyleDesignerWorkspace({ children, load = loadBaseStyle }: Props) {
  const { state, setState, ready } = useFragmentState<DesignerViewState>(
    EMPTY_DESIGNER,
    decodeDesignerView,
    encodeDesignerView,
  );
  const { design, camera } = state;
  const unit = useDistanceUnit();
  const [surface, setSurface] = useState<MapSurface | null>(null);
  const [loaded, setLoaded] = useState<{ id: BaseId; style: StyleSpecification } | null>(null);
  const [imported, setImported] = useState<{ name: string; style: StyleSpecification } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [inspected, setInspected] = useState<Inspected | null>(null);
  const picked = useRef<HTMLInputElement>(null);

  const update = useCallback(
    (change: Partial<DesignerViewState>) => setState((current) => ({ ...current, ...change })),
    [setState],
  );
  const setDesign = useCallback(
    (change: (current: Design) => Design) => setState((current) => ({ ...current, design: change(current.design) })),
    [setState],
  );
  useMapInteraction(surface, {
    camera,
    points: [],
    dragLayerId: 'none',
    onCamera: useCallback((next) => update({ camera: next }), [update]),
    onClick: noop,
    onDrag: noop,
  });

  // The base style the design lies over: the one chosen, or the one imported.
  useEffect(() => {
    if (!ready || imported) return;
    let current = true;
    setProblem(null);
    load(design.from)
      .then((style) => current && setLoaded({ id: design.from, style }))
      .catch(() => current && setProblem('The map style could not be loaded. Check the connection and try again.'));
    return () => {
      current = false;
    };
  }, [ready, design.from, imported, load]);
  const base = imported?.style ?? (loaded?.id === design.from ? loaded.style : null);

  const designed = useMemo(() => (base ? applyDesign(base, design) : null), [base, design]);

  // Changes are laid over the map in place, which does not blink; a different base is loaded afresh.
  const shownBase = useRef<StyleSpecification | null>(null);
  useEffect(() => {
    if (!surface || !designed || !base) return;
    surface.setStyleSpec(designed, { diff: shownBase.current === base });
    shownBase.current = base;
  }, [surface, designed, base]);

  // A click on the map says what is there.
  useEffect(() => {
    if (!surface) return;
    return surface.onClick((point) => setInspected({ point, hits: surface.featuresAt(point) }));
  }, [surface]);

  const layerById = useMemo(() => new Map((designed?.layers ?? []).map((layer) => [layer.id, layer])), [designed]);
  const cards = useMemo(() => {
    if (!inspected || !designed) return [];
    const background = designed.layers.find((layer) => layer.type === 'background');
    const found = inspected.hits
      .filter((hit) => layerById.has(hit.layerId))
      .map((hit) => ({ layer: layerById.get(hit.layerId) as LayerSpecification, name: hit.name }));
    // The ground is not a feature that can be hit, so it is always offered last.
    if (background && !found.some((card) => card.layer.id === background.id))
      found.push({ layer: background, name: null });
    return found.slice(0, MAX_CARDS);
  }, [inspected, designed, layerById]);

  const edit = (id: string, change: EditChange) =>
    setDesign((current) => {
      const merged = Object.fromEntries(
        Object.entries({ ...current.edits[id], ...change }).filter(([, value]) => value !== undefined),
      ) as LayerEdit;
      const edits = { ...current.edits };
      if (Object.keys(merged).length > 0) edits[id] = merged;
      else delete edits[id];
      return { ...current, edits };
    });
  const resetLayer = (id: string) =>
    setDesign((current) => {
      const edits = { ...current.edits };
      delete edits[id];
      return { ...current, edits };
    });
  const setGroupColor = (group: ColorGroup, color: string) =>
    setDesign((current) => ({ ...current, colors: { ...current.colors, [group]: color } }));
  const toggleGroup = (group: (typeof HIDEABLE)[number]) =>
    setDesign((current) => ({
      ...current,
      hidden: current.hidden.includes(group)
        ? current.hidden.filter((one) => one !== group)
        : [...current.hidden, group],
    }));

  const chooseBase = (from: BaseId) => {
    setImported(null);
    setDesign((current) => ({ ...current, from }));
  };

  const contrast = useMemo(() => (designed ? labelContrast(designed) : []), [designed]);
  const hard = contrast.filter((row) => !row.passes);

  const fixNames = (ids: readonly string[]) =>
    setDesign((current) => {
      const edits = { ...current.edits };
      for (const row of contrast) {
        if (ids.includes(row.layerId))
          edits[row.layerId] = { ...edits[row.layerId], color: toHex(readableOn(row.backdrop)) };
      }
      return { ...current, edits };
    });

  const exportStyle = () => {
    if (designed) saveText(JSON.stringify(designed, null, 2), 'map-style.json', 'application/json');
  };
  const importStyle = async (file: File | undefined) => {
    if (!file) return;
    try {
      const style = await readStyleFile(file);
      setProblem(null);
      setImported({ name: file.name, style });
      setDesign(() => ({ ...EMPTY_DESIGN, from: design.from }));
      setInspected(null);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'That file could not be read.');
    }
  };

  const swatch = (group: ColorGroup) => {
    const set = design.colors[group];
    if (set) return set;
    const found = base ? groupColor(base, group) : null;
    return found ? toHex(found) : '#808080';
  };

  return (
    <Workspace
      panel={
        <>
          <div data-started={!isUntouched(design)}>{children}</div>

          <section className={SECTION} aria-label="Start from">
            <h2 className={HEADING}>1. Start from</h2>
            <div className="grid grid-cols-4 gap-1.5">
              {BASES.map((id) => (
                <label
                  key={id}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line px-1 text-center text-xs font-semibold has-checked:border-transparent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name="base"
                    className="sr-only"
                    checked={!imported && design.from === id}
                    disabled={!ready}
                    onChange={() => chooseBase(id)}
                  />
                  {BASE_LABELS[id]}
                </label>
              ))}
            </div>
            {imported && (
              <p className="text-xs text-muted">
                Editing your file “{imported.name}”. An imported style is not kept in the page address.
              </p>
            )}
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">Palettes</legend>
              {PALETTES.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 text-xs font-semibold hover:bg-tint"
                  onClick={() => {
                    if (!imported) setDesign((current) => ({ ...current, from: palette.base, colors: palette.colors }));
                    else setDesign((current) => ({ ...current, colors: palette.colors }));
                  }}
                >
                  <span className="flex" aria-hidden="true">
                    {(['land', 'water', 'parks', 'roads'] as const).map((group) => (
                      <span
                        key={group}
                        className="size-3 first:rounded-l-sm last:rounded-r-sm"
                        style={{ background: palette.colors[group] }}
                      />
                    ))}
                  </span>
                  {palette.label}
                </button>
              ))}
            </fieldset>
          </section>

          <section className={SECTION} aria-label="What you clicked">
            <h2 className={HEADING}>2. Click the map</h2>
            {!inspected ? (
              <p className="text-sm text-muted">
                Click a road, a lake, a park, a building or a name on the map. The things at that spot are listed here,
                each with what you can change on it.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted">
                  {inspected.hits.length === 0
                    ? 'Only the ground is here.'
                    : `${inspected.hits.length} ${inspected.hits.length === 1 ? 'layer' : 'layers'} drawn here, top first.`}
                </p>
                <ul className="flex flex-col gap-2" aria-label="Layers at the click">
                  {cards.map(({ layer, name }) => (
                    <LayerCard
                      key={layer.id}
                      layer={layer as never}
                      name={name}
                      edit={design.edits[layer.id]}
                      onEdit={(change) => edit(layer.id, change)}
                      onReset={() => resetLayer(layer.id)}
                      onGroupColor={(color) => {
                        const group = colorGroupOf(groupOf(layer as never), layer as never);
                        if (group) {
                          setGroupColor(group, color);
                          resetLayer(layer.id);
                        }
                      }}
                    />
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className={SECTION} aria-label="Colours">
            <h2 className={HEADING}>3. Colours of everything</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {COLOR_GROUPS.map((group) => (
                <label key={group} className="flex items-center justify-between gap-2 text-sm">
                  <span>{COLOR_GROUP_LABELS[group]}</span>
                  <input
                    type="color"
                    className="h-9 w-12 cursor-pointer rounded-lg border border-line bg-panel p-0.5"
                    value={swatch(group)}
                    disabled={!base}
                    aria-label={`${COLOR_GROUP_LABELS[group]} colour`}
                    onChange={(event) => setGroupColor(group, event.target.value)}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className={SECTION} aria-label="Layers">
            <h2 className={HEADING}>4. Show and hide</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {HIDEABLE.map((group) => (
                <label key={group} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 accent-accent"
                    checked={!design.hidden.includes(group)}
                    onChange={() => toggleGroup(group)}
                  />
                  {GROUP_LABELS[group]}
                </label>
              ))}
            </div>
          </section>

          <section className={SECTION} aria-label="Names">
            <h2 className={HEADING}>5. Names</h2>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Size</span>
              <input
                type="range"
                min={60}
                max={160}
                step={5}
                className="w-40 accent-accent"
                value={Math.round(design.labelScale * 100)}
                aria-label="Name size"
                onChange={(event) =>
                  setDesign((current) => ({ ...current, labelScale: Number(event.target.value) / 100 }))
                }
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>How many</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                className="w-40 accent-accent"
                value={Math.round(design.density * 100)}
                aria-label="How many names"
                onChange={(event) =>
                  setDesign((current) => ({ ...current, density: Number(event.target.value) / 100 }))
                }
              />
            </label>
            <div
              role="status"
              className={`rounded-xl px-3 py-2.5 text-sm ${hard.length === 0 ? 'bg-tint' : 'bg-route/10'}`}
            >
              {contrast.length === 0 ? (
                'No names are shown.'
              ) : hard.length === 0 ? (
                <>All {contrast.length} kinds of name are easy to read (contrast 4.5 or more).</>
              ) : (
                <div className="flex flex-col gap-2">
                  <p>
                    {hard.length} of {contrast.length} kinds of name are hard to read against what is behind them.
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {hard.slice(0, 5).map((row) => (
                      <li key={row.layerId} className="flex items-center gap-2 text-xs">
                        <span
                          className="rounded px-1.5 py-0.5 text-sm font-bold"
                          style={{ background: colorText(row.backdrop), color: colorText(row.text) }}
                          aria-hidden="true"
                        >
                          Aa
                        </span>
                        <span className="min-w-0 flex-1 truncate">{row.title}</span>
                        <span className="tabular-nums">{row.ratio.toFixed(1)}:1</span>
                        <button
                          type="button"
                          className="font-semibold underline"
                          onClick={() => fixNames([row.layerId])}
                        >
                          Fix
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className={BUTTON} onClick={() => fixNames(hard.map((row) => row.layerId))}>
                    Fix all {hard.length}
                  </button>
                </div>
              )}
            </div>
          </section>

          <section className={SECTION} aria-label="Save">
            <h2 className={HEADING}>6. Keep it</h2>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={BUTTON} disabled={!designed} onClick={exportStyle}>
                Download style
              </button>
              <button type="button" className={BUTTON} onClick={() => picked.current?.click()}>
                Open a style file
              </button>
              <input
                ref={picked}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  void importStyle(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </div>
            <button
              type="button"
              className={BUTTON}
              disabled={isUntouched(design) && !imported}
              onClick={() => {
                setImported(null);
                setDesign((current) => ({ ...EMPTY_DESIGN, from: current.from }));
              }}
            >
              Start again
            </button>
            <p className="text-xs leading-relaxed text-muted">
              The design is kept in the page address, so a link shares it. The style file is a MapLibre style, which any
              MapLibre map can use. Nothing is uploaded: your file is read in this browser.
            </p>
            {problem && (
              <p role="alert" className="text-sm text-route">
                {problem}
              </p>
            )}
          </section>
        </>
      }
      map={
        ready && (
          <MapCanvas
            basemap="bright"
            scaleUnit={DISTANCE_UNITS[unit].scale}
            camera={camera ?? { lat: 47.6062, lon: -122.3321, zoom: 12, bearing: 0, pitch: 0 }}
            panelBeside
            label="Map"
            onSurface={setSurface}
          />
        )
      }
    />
  );
}
