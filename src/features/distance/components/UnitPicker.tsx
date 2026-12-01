import { DISTANCE_UNITS, type DistanceUnit, isDistanceUnit } from '../domain/distanceUnits';

interface Props {
  value: DistanceUnit;
  onChange: (value: DistanceUnit) => void;
}

export function UnitPicker({ value, onChange }: Props) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      Units
      <select
        className="min-h-11 rounded-lg border border-line bg-panel px-3"
        value={value}
        onChange={(event) => {
          if (isDistanceUnit(event.target.value)) onChange(event.target.value);
        }}
      >
        {Object.entries(DISTANCE_UNITS).map(([id, unit]) => (
          <option key={id} value={id}>
            {unit.label}
          </option>
        ))}
      </select>
    </label>
  );
}
