import type { ShapeKind } from '../domain/describeFeature';

const SHAPES: Record<ShapeKind, string> = {
  point: 'M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  line: 'M3 15l5-8 4 4 5-7',
  area: 'M4 6l8-3 5 7-4 7-9-3z',
  group: 'M3 3h6v6H3zM11 11h6v6h-6z',
  none: 'M5 10h10',
};

/** A small picture of what a feature is, in the colour it has on the map. */
export function ShapeIcon({ kind }: { kind: ShapeKind }) {
  const solid = kind === 'point';
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`size-5 shrink-0 ${kind === 'none' ? 'text-muted' : 'text-[#1a73e8]'}`}
      fill={solid ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={SHAPES[kind]} />
    </svg>
  );
}
