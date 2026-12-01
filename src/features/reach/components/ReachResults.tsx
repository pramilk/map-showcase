import { type DistanceUnit, DISTANCE_UNITS } from '../../../shared/path/distanceUnits';
import { TRAVEL_MODES, type TravelMode } from '../../../shared/routing/travelModes';
import { REACH_STYLES } from '../domain/reachModes';
import type { Reach } from '../services/ReachCalculator';

interface Props {
  modes: readonly TravelMode[];
  areas: readonly Reach[];
  unit: DistanceUnit;
  onToggle: (mode: TravelMode) => void;
}

/** "12.4 sq mi": the ground an area covers, in the chosen units. */
export function formatArea(squareMetres: number, unit: DistanceUnit): string {
  const value = squareMetres / DISTANCE_UNITS[unit].metres ** 2;
  const digits = value < 10 ? 2 : value < 100 ? 1 : 0;
  const number = value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${number} sq ${unit}`;
}

/**
 * The ways of travelling, each a switch that doubles as the map's key: its colour and line, and the ground reached.
 */
export function ReachResults({ modes, areas, unit, onToggle }: Props) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">Travel by</legend>
      {(Object.keys(TRAVEL_MODES) as TravelMode[]).map((mode) => {
        const on = modes.includes(mode);
        const area = areas.find((candidate) => candidate.mode === mode);
        const { color, dash } = REACH_STYLES[mode];
        return (
          <label
            key={mode}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input type="checkbox" className="size-4.5 accent-accent" checked={on} onChange={() => onToggle(mode)} />
            <span className="font-semibold">{TRAVEL_MODES[mode].label}</span>
            <svg viewBox="0 0 28 6" aria-hidden="true" className="h-1.5 w-7">
              <path d="M0 3H28" stroke={color} strokeWidth="3" strokeDasharray={dash?.map((n) => n * 2.5).join(' ')} />
            </svg>
            <span className="ml-auto text-right font-semibold tabular-nums">
              {on && area ? formatArea(area.squareMetres, unit) : ''}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
