import { BASEMAPS, type BasemapId, isBasemapId } from './basemaps';

interface Props {
  value: BasemapId;
  onChange: (value: BasemapId) => void;
}

export function BasemapPicker({ value, onChange }: Props) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      Basemap
      <select
        className="min-h-11 rounded-lg border border-line bg-panel px-3"
        value={value}
        onChange={(event) => {
          if (isBasemapId(event.target.value)) onChange(event.target.value);
        }}
      >
        {Object.entries(BASEMAPS).map(([id, basemap]) => (
          <option key={id} value={id}>
            {basemap.label}
          </option>
        ))}
      </select>
    </label>
  );
}
