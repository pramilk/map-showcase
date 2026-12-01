import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Workspace } from '../../../shared/components/Workspace';
import { savePng, saveSvg } from '../../../shared/svgmap/saveImage';
import { useFragmentState } from '../../../shared/url/useFragmentState';
import type { Country50 } from '../data/countries50m';
import type { DisputedAreaData } from '../data/disputedAreas';
import {
  areaBbox,
  assignment,
  CATEGORIES,
  type Category,
  colorOf,
  DATA_SOURCES,
  DISCLAIMER,
  exportDisputedSvg,
  filterAreas,
  indexCountries,
  MAP_COLORS,
  prepareAreas,
  readingFor,
  ringsPath,
  VIEWPOINTS,
  viewGroups,
} from '../domain/disputedBorders';
import {
  type DisputedViewState,
  decodeDisputedView,
  EMPTY_DISPUTED,
  encodeDisputedView,
} from '../domain/disputedViewState';
import { DisputedMap, HEIGHT, TOP, WIDTH } from './DisputedMap';

const EXAMPLES = [
  { label: 'Crimea, as Russia shows it', area: 'crimea', view: 'RU' },
  { label: 'Aksai Chin, as India shows it', area: 'aksai-chin', view: 'IN' },
  { label: 'Western Sahara, on the ground', area: 'w-sahara', view: '' },
];
const FIELD = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 text-sm';
const BUTTON =
  'min-h-11 cursor-pointer rounded-xl border border-line px-3 text-sm font-semibold hover:bg-tint disabled:opacity-40';
/** Fill of an area no country is shown as holding. */
const NOBODY = '#ffffff';

interface Data {
  countries: readonly Country50[];
  areas: readonly DisputedAreaData[];
}

export function DisputedWorkspace({ children }: { children: ReactNode }) {
  const { state, setState, ready } = useFragmentState<DisputedViewState>(
    EMPTY_DISPUTED,
    decodeDisputedView,
    encodeDisputedView,
  );
  const { view } = state;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all([import('../data/countries50m'), import('../data/disputedAreas')]).then(
      ([countries, areas]) => live && setData({ countries: countries.COUNTRIES_50M, areas: areas.DISPUTED_AREAS }),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const index = useMemo(() => indexCountries(data?.countries ?? []), [data]);
  const areas = useMemo(() => prepareAreas(data?.areas ?? []), [data]);
  const countryPaths = useMemo(
    () =>
      (data?.countries ?? []).map((country) => ({
        id: country.code,
        d: ringsPath(country.rings),
        color: MAP_COLORS[country.color % MAP_COLORS.length] as string,
      })),
    [data],
  );
  const areaPaths = useMemo(() => new Map(areas.map((area) => [area.id, ringsPath(area.rings)])), [areas]);
  const shapes = useMemo(
    () =>
      areas.map((area) => {
        const { country } = assignment(area, view, index);
        const color = country ? (MAP_COLORS[colorOf(country, index) % MAP_COLORS.length] as string) : NOBODY;
        return { id: area.id, name: area.name, d: areaPaths.get(area.id) ?? '', color };
      }),
    [areas, view, index, areaPaths],
  );

  const selected = areas.find((area) => area.id === state.area) ?? null;
  const focus = useMemo(() => (selected ? areaBbox(selected) : null), [selected]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | ''>('');
  const [onlyDiffering, setOnlyDiffering] = useState(false);
  const listed = filterAreas(areas, { query, category, view, onlyDiffering }, index);
  const select = (area: string | null) => setState((current) => ({ ...current, area }));

  const [problem, setProblem] = useState<string | null>(null);
  const viewName = VIEWPOINTS.find((candidate) => candidate.code === view)?.name ?? '';
  const save = async (kind: 'svg' | 'png') => {
    setProblem(null);
    const svg = exportDisputedSvg({
      view: { x: -WIDTH / 2, y: TOP, width: WIDTH, height: HEIGHT },
      width: 1600,
      height: Math.round((1600 * HEIGHT) / WIDTH),
      countries: (data?.countries ?? []).map((country, i) => ({ d: countryPaths[i]?.d ?? '', color: country.color })),
      areas: areas.map((area) => ({
        d: areaPaths.get(area.id) ?? '',
        color: colorOf(assignment(area, view, index).country, index),
        selected: area.id === state.area,
      })),
      caption: view ? `Borders as ${viewName} shows them` : viewName,
    });
    try {
      if (kind === 'svg') saveSvg(svg, 'disputed-borders');
      else {
        const [width, height] =
          /width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/.exec(svg)?.slice(1).map(Number) ?? [];
        await savePng(svg, 'disputed-borders', Math.round(width ?? 1600), Math.round(height ?? 900));
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Workspace
      tall
      panel={
        <>
          <div data-started={state.area !== null || view !== ''}>{children}</div>
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              Show borders as
              <select
                aria-label="Viewpoint"
                disabled={!ready}
                className={FIELD}
                value={view}
                onChange={(event) => setState((current) => ({ ...current, view: event.target.value }))}
              >
                {VIEWPOINTS.map(({ code, name }) => (
                  <option key={code} value={code}>
                    {code ? `${name} shows them` : name}
                  </option>
                ))}
              </select>
            </label>
            {selected ? (
              <section aria-label="Chosen area" className="flex flex-col gap-2 rounded-xl bg-tint px-4 py-3 text-sm">
                <h2 className="font-display text-lg font-bold">{selected.name}</h2>
                <p>{selected.description}</p>
                <p role="status" className="font-semibold">
                  Shown here as: {assignment(selected, view, index).label}
                </p>
                <dl>
                  {viewGroups(selected, index).map(({ label, views }) => (
                    <div key={label} className="border-t border-line py-1.5">
                      <dt className="font-semibold">{label}</dt>
                      <dd className="text-xs text-muted">{views.join(', ')}</dd>
                    </div>
                  ))}
                </dl>
                {readingFor(selected.id).length > 0 && (
                  <p className="text-xs">
                    Read more:{' '}
                    {readingFor(selected.id).map(({ title, url }, i) => (
                      <span key={url}>
                        {i > 0 && ', '}
                        <a className="text-accent underline" href={url} rel="noopener">
                          {title}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
                <button
                  type="button"
                  className="min-h-10 self-start font-semibold text-accent underline underline-offset-4"
                  onClick={() => select(null)}
                >
                  Back to all areas
                </button>
              </section>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLES.map((example) => (
                    <button
                      key={example.label}
                      type="button"
                      disabled={!ready}
                      className={BUTTON}
                      onClick={() => setState({ area: example.area, view: example.view })}
                    >
                      {example.label}
                    </button>
                  ))}
                </div>
                <input
                  type="search"
                  aria-label="Find an area"
                  placeholder="Find an area or country"
                  className={FIELD}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <select
                  aria-label="Kind of dispute"
                  className={FIELD}
                  value={category}
                  onChange={(event) => setCategory(event.target.value as Category | '')}
                >
                  <option value="">All kinds</option>
                  {CATEGORIES.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
                {view && (
                  <label className="flex min-h-10 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4.5 accent-accent"
                      checked={onlyDiffering}
                      onChange={(event) => setOnlyDiffering(event.target.checked)}
                    />
                    Only where this view differs from control on the ground
                  </label>
                )}
                <ul aria-label="Disputed areas" className="max-h-72 overflow-y-auto text-sm">
                  {listed.map((area) => (
                    <li key={area.id}>
                      <button
                        type="button"
                        className="min-h-10 w-full cursor-pointer rounded-lg px-2 text-left hover:bg-tint"
                        onClick={() => select(area.id)}
                      >
                        {area.name}
                      </button>
                    </li>
                  ))}
                </ul>
                {data && listed.length === 0 && <p className="text-sm text-muted">No area matches.</p>}
              </>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={BUTTON} disabled={!data} onClick={() => save('svg')}>
                Save SVG
              </button>
              <button type="button" className={BUTTON} disabled={!data} onClick={() => save('png')}>
                Save PNG
              </button>
            </div>
            {(problem || failed) && (
              <p role="alert" className="text-sm text-route">
                {problem ?? 'The map data could not be loaded. Reload the page to try again.'}
              </p>
            )}
          </div>
        </>
      }
      map={
        <div className="flex flex-col gap-3 p-4 md:h-full md:overflow-y-auto md:pl-[24.5rem]">
          <DisputedMap countries={countryPaths} areas={shapes} selected={state.area} focus={focus} onSelect={select} />
          <p className="text-xs text-muted">
            Dashed outlines are disputed areas, coloured as the country the chosen view gives them to; white where it
            gives them to none.
          </p>
          <section aria-label="Disclaimer" className="rounded-xl border border-line px-4 py-3 text-xs">
            <h2 className="font-bold">{DISCLAIMER.title}</h2>
            <ul className="mt-1 list-disc pl-4 text-muted">
              {DISCLAIMER.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="mt-1">
              Sources:{' '}
              {DATA_SOURCES.map(({ title, url }, i) => (
                <span key={url}>
                  {i > 0 && ', '}
                  <a className="text-accent underline" href={url} rel="noopener">
                    {title}
                  </a>
                </span>
              ))}
            </p>
          </section>
        </div>
      }
    />
  );
}
