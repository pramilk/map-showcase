import { DISTANCE_UNITS, type DistanceUnit, isDistanceUnit } from './distanceUnits';

interface Props {
  value: DistanceUnit;
  onChange: (value: DistanceUnit) => void;
}

/** A segmented switch: three short choices are quicker to see than a drop-down. */
export function UnitPicker({ value, onChange }: Props) {
  return (
    <fieldset className="flex self-start rounded-lg bg-tint p-0.5">
      <legend className="sr-only">Units</legend>
      {Object.entries(DISTANCE_UNITS).map(([id, unit]) => (
        <label
          key={id}
          title={unit.label}
          className="flex min-h-10 min-w-12 cursor-pointer items-center justify-center rounded-md px-2 text-sm font-medium text-muted has-checked:bg-panel has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="unit"
            className="sr-only"
            aria-label={unit.label}
            checked={value === id}
            onChange={() => {
              if (isDistanceUnit(id)) onChange(id);
            }}
          />
          {id}
        </label>
      ))}
    </fieldset>
  );
}
