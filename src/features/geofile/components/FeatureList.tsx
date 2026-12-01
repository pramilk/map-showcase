import { useEffect, useRef, useState } from 'react';
import type { Feature } from '../../../shared/geodata/geoGeometry';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { featureName, featureSize, shapeKind } from '../domain/describeFeature';
import { ShapeIcon } from './ShapeIcon';

const MAX_ROWS = 100;
/** A search box earns its room only when the list is longer than a glance. */
const SEARCH_FROM = 10;

const written = (value: unknown) => (typeof value === 'string' ? value : (JSON.stringify(value) ?? 'null'));

interface Props {
  features: readonly Feature[];
  selected: number | null;
  unit: DistanceUnit;
  onSelect: (index: number | null) => void;
  /** The feature being pointed at or focused, to be picked out on the map. */
  onHover: (index: number | null) => void;
}

/** The features by name; the selected one shows its properties. Clicking a shape on the map selects it here. */
export function FeatureList({ features, selected, unit, onSelect, onHover }: Props) {
  const [query, setQuery] = useState('');
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (selected !== null)
      list.current?.querySelector('[aria-expanded="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [selected]);

  const wanted = query.trim().toLowerCase();
  const matching = features.flatMap((feature, index) =>
    !wanted || featureName(feature, index).toLowerCase().includes(wanted) ? [index] : [],
  );
  // The first rows, and the selected one wherever it is.
  const shown = matching.slice(0, MAX_ROWS);
  if (selected !== null && selected < features.length && !shown.includes(selected)) shown.unshift(selected);

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      {features.length > SEARCH_FROM && (
        <input
          type="search"
          aria-label="Find a feature by name"
          placeholder="Find by name"
          className="min-h-11 w-full rounded-xl border border-line bg-panel px-3"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      )}
      <ul ref={list} aria-label="Features">
        {shown.map((index) => {
          const feature = features[index];
          if (!feature) return null;
          const open = index === selected;
          const properties = Object.entries(feature.properties ?? {});
          return (
            <li key={index} className={`rounded-lg ${open ? 'bg-tint' : ''}`}>
              <button
                type="button"
                aria-expanded={open}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 text-left hover:bg-tint"
                onClick={() => onSelect(open ? null : index)}
                onPointerEnter={() => onHover(index)}
                onPointerLeave={() => onHover(null)}
                onFocus={() => onHover(index)}
                onBlur={() => onHover(null)}
              >
                <ShapeIcon kind={shapeKind(feature)} />
                <span className="line-clamp-2 min-w-0 flex-1 leading-snug break-words">
                  {featureName(feature, index)}
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">{featureSize(feature, unit)}</span>
              </button>
              {open && (
                <dl className="mx-2 border-t border-line py-2 text-xs break-words">
                  {properties.length === 0 && <dt className="text-muted">No properties.</dt>}
                  {properties.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-2 py-0.5">
                      <dt className="text-muted">{key}</dt>
                      <dd>{written(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
      {matching.length === 0 && <p className="text-muted">No feature has that name.</p>}
      {matching.length > MAX_ROWS && (
        <p className="text-xs text-muted">
          {MAX_ROWS} of {matching.length.toLocaleString('en-US')} are listed. Search by name or click a shape on the
          map.
        </p>
      )}
    </div>
  );
}
