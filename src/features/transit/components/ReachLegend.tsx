import { bandColors, bandEdges } from '../domain/reachBands';

interface Props {
  limit: number;
  exact: boolean;
  samples: number;
}

/** The key to the map's colours, as one stepped bar labelled at each edge. */
export function ReachLegend({ limit, exact, samples }: Props) {
  const edges = bandEdges(limit);
  const colors = bandColors(edges.length);
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        Minutes to get there
      </figcaption>
      <div
        className="flex gap-0.5"
        role="img"
        aria-label={`Colours from darkest, under ${edges[0]} minutes, to palest, up to ${limit} minutes`}
      >
        {colors.map((color, i) => (
          <span
            key={color + String(i)}
            className="h-3 flex-1 first:rounded-l-full last:rounded-r-full"
            style={{ background: color }}
          />
        ))}
      </div>
      <div className="flex text-[0.7rem] font-semibold text-muted tabular-nums" aria-hidden="true">
        <span className="w-0">0</span>
        {edges.map((edge) => (
          <span key={edge} className="flex-1 text-right">
            {edge}
          </span>
        ))}
      </div>
      <p className="text-xs text-muted">
        {exact
          ? 'Leaving at exactly this time. A minute either way can catch or miss a bus.'
          : `The typical time: the middle of ${samples || 15} departures over half an hour, so a lucky or unlucky connection does not decide it.`}
      </p>
    </figure>
  );
}
