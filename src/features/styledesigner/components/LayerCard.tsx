import type { LayerSpecification } from 'maplibre-gl';
import { parseColor, toHex } from '../domain/colors';
import {
  COLOR_GROUP_LABELS,
  canScale,
  colorGroupOf,
  colorOf,
  colorProperty,
  type EditChange,
  GROUP_LABELS,
  groupOf,
  type LayerEdit,
  layerTitle,
  opacityProperty,
} from '../domain/styleModel';

interface Props {
  /** The layer as the design now makes it, so the controls show what is on the map. */
  layer: LayerSpecification & { 'source-layer'?: string };
  /** What was clicked, if it has a name. */
  name: string | null;
  edit: LayerEdit | undefined;
  onEdit: (change: EditChange) => void;
  onReset: () => void;
  /** Gives the whole group this colour. */
  onGroupColor: (color: string) => void;
}

const FIELD = 'flex items-center justify-between gap-3 text-sm';
const COLOR_INPUT = 'h-9 w-14 cursor-pointer rounded-lg border border-line bg-panel p-0.5';

/** The controls for one style layer: what can be changed on the thing that was clicked. */
export function LayerCard({ layer, name, edit, onEdit, onReset, onGroupColor }: Props) {
  const group = groupOf(layer);
  const colorGroup = colorGroupOf(group, layer);
  const color = colorOf(layer);
  const hex = color ? toHex(color) : '#808080';
  const paint = (layer.paint ?? {}) as Record<string, unknown>;
  const halo =
    layer.type === 'symbol' && typeof paint['text-halo-color'] === 'string' ? paint['text-halo-color'] : null;
  const opacityName = opacityProperty(layer);
  const opacity =
    edit?.opacity ?? (typeof paint[opacityName ?? ''] === 'number' ? (paint[opacityName ?? ''] as number) : 1);
  const kind = layer.type === 'symbol' ? 'Text size' : 'Line width';
  const label = layerTitle(layer.id);
  const hidden = edit?.hidden === true;

  return (
    <li className="flex flex-col gap-2.5 rounded-xl border border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name ?? GROUP_LABELS[group]}</p>
          <p className="truncate text-xs text-muted">
            {GROUP_LABELS[group]} · {label}
          </p>
        </div>
        {edit && (
          <button type="button" className="shrink-0 text-xs font-medium text-muted underline" onClick={onReset}>
            Reset
          </button>
        )}
      </div>

      {colorProperty(layer) && (
        <label className={FIELD}>
          <span>{layer.type === 'symbol' ? 'Text colour' : 'Colour'}</span>
          <input
            type="color"
            className={COLOR_INPUT}
            value={hex}
            aria-label={`${label} colour`}
            onChange={(event) => onEdit({ color: event.target.value })}
          />
        </label>
      )}
      {halo !== null && (
        <label className={FIELD}>
          <span>Outline colour</span>
          <input
            type="color"
            className={COLOR_INPUT}
            value={toHex(parseColor(halo) ?? { r: 255, g: 255, b: 255, a: 1 })}
            aria-label={`${label} outline colour`}
            onChange={(event) => onEdit({ halo: event.target.value })}
          />
        </label>
      )}
      {opacityName && (
        <label className={FIELD}>
          <span>Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(opacity * 100)}
            aria-label={`${label} opacity`}
            className="w-32 accent-accent"
            onChange={(event) => onEdit({ opacity: Number(event.target.value) / 100 })}
          />
        </label>
      )}
      {canScale(layer) && (
        <label className={FIELD}>
          <span>{kind}</span>
          <input
            type="range"
            min={50}
            max={300}
            step={5}
            value={Math.round((edit?.scale ?? 1) * 100)}
            aria-label={`${label} ${kind.toLowerCase()}`}
            className="w-32 accent-accent"
            onChange={(event) => onEdit({ scale: Number(event.target.value) / 100 })}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={hidden}
          className="min-h-9 cursor-pointer rounded-lg border border-line px-3 text-xs font-semibold hover:bg-tint aria-pressed:bg-tint"
          onClick={() => onEdit({ hidden: hidden ? undefined : true })}
        >
          {hidden ? 'Show this layer' : 'Hide this layer'}
        </button>
        {colorGroup && (
          <button
            type="button"
            className="min-h-9 cursor-pointer rounded-lg border border-line px-3 text-xs font-semibold hover:bg-tint"
            onClick={() => onGroupColor(hex)}
          >
            Use this colour for all {COLOR_GROUP_LABELS[colorGroup].toLowerCase()}
          </button>
        )}
      </div>
    </li>
  );
}
