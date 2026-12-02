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
import { ArrowIcon, BackIcon, ChevronIcon, DownloadIcon, GlobeIcon, SearchIcon } from './panelIcons';

const EXAMPLES = [
  { label: 'Crimea, as Russia shows it', area: 'crimea', view: 'RU' },
  { label: 'Aksai Chin, as India shows it', area: 'aksai-chin', view: 'IN' },
  { label: 'Western Sahara, on the ground', area: 'w-sahara', view: '' },
];
/** The kinds of dispute in a word or two, for the rows and the filter. */
const SHORT: Record<Category, string> = {
  claimed: 'Claimed',
  self: 'Self-governing',
  unclear: 'Shared',
  special: 'Zone',
};

/** The small heading of a part of the panel. */
function Label({ children }: { children: ReactNode }) {
  return <h2 className="text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">{children}</h2>;
}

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

  /** The colour each area has on the map, for the swatches beside the names. */
  const colorById = useMemo(() => new Map(shapes.map((shape) => [shape.id, shape.color])), [shapes]);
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
          <div className="flex flex-col gap-6 border-t border-line pt-5">
            <section className="flex flex-col gap-2">
              <Label>Whose map?</Label>
              <div className="relative">
                <GlobeIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-accent" />
                <select
                  aria-label="Viewpoint"
                  disabled={!ready}
                  className={`${FIELD} cursor-pointer appearance-none pr-10 pl-11 font-semibold`}
                  value={view}
                  onChange={(event) => setState((current) => ({ ...current, view: event.target.value }))}
                >
                  {VIEWPOINTS.map(({ code, name }) => (
                    <option key={code} value={code}>
                      {code ? `${name} shows them` : name}
                    </option>
                  ))}
                </select>
                <ChevronIcon className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {view
                  ? `Every disputed area is coloured as ${viewName} draws it.`
                  : 'Every disputed area is coloured as it is controlled today, whoever claims it.'}
              </p>
            </section>

            {selected ? (
              <section aria-label="Chosen area" className="flex flex-col gap-4">
                <button
                  type="button"
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 self-start rounded-lg text-sm font-semibold text-accent hover:underline"
                  onClick={() => select(null)}
                >
                  <BackIcon className="size-4" />
                  Back to all areas
                </button>
                <div className="flex flex-col gap-2.5 rounded-2xl bg-tint p-4">
                  <h2 className="font-display text-xl leading-tight font-bold tracking-tight">{selected.name}</h2>
                  <span className="self-start rounded-full border border-line px-2.5 py-0.5 text-[0.7rem] font-semibold text-muted">
                    {CATEGORIES.find((entry) => entry.id === selected.category)?.label}
                  </span>
                  <p className="text-sm leading-relaxed">{selected.description}</p>
                </div>
                <div role="status" className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <span
                    aria-hidden="true"
                    className="size-10 shrink-0 rounded-xl border border-black/15"
                    style={{ backgroundColor: colorById.get(selected.id) ?? NOBODY }}
                  />
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold tracking-[0.1em] text-muted uppercase">Shown here as</p>
                    <p className="font-semibold">{assignment(selected, view, index).label}</p>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Label>How each view draws it</Label>
                  <ul>
                    {viewGroups(selected, index).map(({ label, views }) => (
                      <li key={label} className="border-t border-line py-2.5">
                        <p className="text-sm font-semibold">{label}</p>
                        <p className="text-xs leading-relaxed text-muted">{views.join(', ')}</p>
                      </li>
                    ))}
                  </ul>
                </div>
                {readingFor(selected.id).length > 0 && (
                  <div className="flex flex-col gap-1">
                    <Label>Read more</Label>
                    <ul className="text-sm">
                      {readingFor(selected.id).map(({ title, url }) => (
                        <li key={url}>
                          <a
                            className="inline-flex min-h-9 items-center text-accent underline underline-offset-4"
                            href={url}
                            rel="noopener"
                          >
                            {title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ) : (
              <>
                <section className="flex flex-col gap-2">
                  <Label>Start with one</Label>
                  <div className="flex flex-col gap-2">
                    {EXAMPLES.map((example) => {
                      const [place, ...how] = example.label.split(', ');
                      const caption = how.join(', ');
                      return (
                        <button
                          key={example.label}
                          type="button"
                          aria-label={example.label}
                          disabled={!ready}
                          className="group flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line px-4 py-2 text-left transition-colors hover:bg-tint disabled:cursor-default disabled:opacity-40"
                          onClick={() => setState({ area: example.area, view: example.view })}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold">{place}</span>
                            <span className="block text-xs text-muted">
                              {caption.charAt(0).toUpperCase() + caption.slice(1)}
                            </span>
                          </span>
                          <ArrowIcon className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="flex flex-col gap-3">
                  <Label>{areas.length > 0 ? `Or look through all ${areas.length}` : 'Or look through them all'}</Label>
                  <div className="relative">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      aria-label="Find an area"
                      placeholder="Find an area or country"
                      className={`${FIELD} pl-10`}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </div>
                  <fieldset className="flex flex-wrap gap-1.5">
                    <legend className="sr-only">Kind of dispute</legend>
                    {[{ id: '' as const, label: 'All' }, ...CATEGORIES].map(({ id, label }) => (
                      <button
                        key={id || 'all'}
                        type="button"
                        aria-pressed={category === id}
                        title={id ? label : undefined}
                        className="min-h-9 cursor-pointer rounded-full border border-line px-3 text-xs font-semibold hover:bg-tint aria-pressed:border-transparent aria-pressed:bg-accent aria-pressed:text-on-accent"
                        onClick={() => setCategory(id)}
                      >
                        {id ? SHORT[id] : label}
                      </button>
                    ))}
                  </fieldset>
                  {view && (
                    <label className="flex min-h-10 cursor-pointer items-start gap-2.5 text-sm leading-snug">
                      <input
                        type="checkbox"
                        className="mt-0.5 size-4.5 shrink-0 accent-accent"
                        checked={onlyDiffering}
                        onChange={(event) => setOnlyDiffering(event.target.checked)}
                      />
                      Only where this view differs from control on the ground
                    </label>
                  )}
                  <ul aria-label="Disputed areas" className="-mx-1 max-h-80 overflow-y-auto px-1 text-sm">
                    {listed.map((area) => (
                      <li key={area.id}>
                        <button
                          type="button"
                          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-left hover:bg-tint"
                          onClick={() => select(area.id)}
                        >
                          <span
                            aria-hidden="true"
                            className="size-3.5 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: colorById.get(area.id) ?? NOBODY }}
                          />
                          <span className="min-w-0 flex-1 truncate">{area.name}</span>
                          <span className="shrink-0 text-[0.7rem] text-muted">{SHORT[area.category]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {data && listed.length === 0 && <p className="text-sm text-muted">No area matches.</p>}
                </section>
              </>
            )}

            <div className="grid grid-cols-2 gap-2 border-t border-line pt-4">
              <button
                type="button"
                className={`${BUTTON} inline-flex items-center justify-center gap-2`}
                disabled={!data}
                onClick={() => save('svg')}
              >
                <DownloadIcon className="size-4" />
                Save SVG
              </button>
              <button
                type="button"
                className={`${BUTTON} inline-flex items-center justify-center gap-2`}
                disabled={!data}
                onClick={() => save('png')}
              >
                <DownloadIcon className="size-4" />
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
