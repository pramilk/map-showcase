import { type ColorScale, formatValue } from '../domain/choropleth';

/** What each colour means. */
export function ChoroplethLegend({ scale, missing }: { scale: ColorScale; missing: number }) {
  const span = scale.max - scale.min;
  return (
    <figure className="flex flex-col gap-1.5 text-xs">
      {scale.classes.length > 0 ? (
        <ul aria-label="Colours" className="flex flex-wrap gap-x-4 gap-y-1">
          {scale.classes.map(({ color, label, count }) => (
            <li key={label} className="flex items-center gap-1.5 tabular-nums">
              <span aria-hidden="true" className="size-3.5 rounded-sm" style={{ background: color }} />
              {label} <span className="text-muted">({count})</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-2 tabular-nums">
          {formatValue(scale.min, span)}
          <span
            aria-hidden="true"
            className="h-3.5 flex-1 rounded-sm"
            style={{ background: `linear-gradient(to right, ${scale.gradient.join(', ')})` }}
          />
          {formatValue(scale.max, span)}
        </div>
      )}
      <figcaption className="text-muted">{missing} countries have no value and are left grey.</figcaption>
    </figure>
  );
}
