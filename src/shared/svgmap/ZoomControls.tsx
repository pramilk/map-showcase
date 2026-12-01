import { MIN_ZOOM, ZOOM_STEP } from '../projections/mapProjections';

interface Props {
  /** What is zoomed, such as "the world map". */
  name: string;
  zoom: number;
  max: number;
  onZoom: (factor: number) => void;
  onReset: () => void;
  canReset: boolean;
}

const BUTTON =
  'flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-lg border border-line bg-panel px-2 text-sm font-semibold hover:bg-tint disabled:cursor-default disabled:opacity-40';

export function ZoomControls({ name, zoom, max, onZoom, onReset, canReset }: Props) {
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="sr-only">Zoom {name}</legend>
      <button
        type="button"
        className={BUTTON}
        aria-label={`Zoom ${name} out`}
        disabled={zoom <= MIN_ZOOM}
        onClick={() => onZoom(1 / ZOOM_STEP)}
      >
        −
      </button>
      <button
        type="button"
        className={BUTTON}
        aria-label={`Zoom ${name} in`}
        disabled={zoom >= max}
        onClick={() => onZoom(ZOOM_STEP)}
      >
        +
      </button>
      <button type="button" className={BUTTON} disabled={!canReset} onClick={onReset}>
        Reset
      </button>
    </fieldset>
  );
}
