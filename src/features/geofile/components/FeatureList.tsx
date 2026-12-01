import { useEffect, useRef } from 'react';
import type { Feature } from '../../../shared/geodata/geoGeometry';
import type { DistanceUnit } from '../../../shared/path/distanceUnits';
import { describeFeature, featureName } from '../domain/describeFeature';

const MAX_ROWS = 200;

const written = (value: unknown) => (typeof value === 'string' ? value : (JSON.stringify(value) ?? 'null'));

interface Props {
  features: readonly Feature[];
  selected: number | null;
  unit: DistanceUnit;
  onSelect: (index: number | null) => void;
}

/** The features by name; the selected one shows its properties. Clicking a shape on the map selects it here. */
export function FeatureList({ features, selected, unit, onSelect }: Props) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (selected !== null)
      list.current?.querySelector('[aria-expanded="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [selected]);
  // The first rows, and the selected one wherever it is.
  const shown = features.slice(0, MAX_ROWS).map((_, index) => index);
  if (selected !== null && selected >= MAX_ROWS && selected < features.length) shown.push(selected);

  return (
    <section aria-label="Features" className="flex flex-col text-sm">
      <h2 className="mb-1 text-xs font-semibold tracking-[0.08em] text-muted uppercase">Features</h2>
      <ul ref={list} className="max-h-80 overflow-y-auto">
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
                className="flex min-h-12 w-full cursor-pointer flex-col justify-center rounded-lg px-2 py-1 text-left hover:bg-tint"
                onClick={() => onSelect(open ? null : index)}
              >
                <span className="w-full truncate font-medium">{featureName(feature, index)}</span>
                <span className="text-xs text-muted tabular-nums">{describeFeature(feature, unit)}</span>
              </button>
              {open && (
                <dl className="px-2 pb-2 font-mono text-xs break-words">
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
      {features.length > MAX_ROWS && (
        <p className="text-xs text-muted">
          The first {MAX_ROWS} of {features.length.toLocaleString('en-US')} are listed. Click any shape on the map.
        </p>
      )}
    </section>
  );
}
