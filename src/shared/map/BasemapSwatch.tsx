import { BASEMAPS, type BasemapId } from './basemaps';

/** A tiny picture of a basemap: land, water and one road. */
export function BasemapSwatch({ id }: { id: BasemapId }) {
  const { land, water, road } = BASEMAPS[id].swatch;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 shrink-0 rounded border border-line">
      <rect width="24" height="24" fill={land} />
      <path d="M15 0C12 8 20 14 17 24H24V0Z" fill={water} />
      <path d="M0 16L24 6" stroke={road} strokeWidth="2.5" />
    </svg>
  );
}
