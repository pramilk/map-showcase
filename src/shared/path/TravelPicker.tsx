import type { GeoPath } from './GeoPath';
import { choiceFits, choiceLabel, isTravelChoice, TRAVEL_CHOICES, type TravelChoice } from './travelChoice';

interface Props {
  value: TravelChoice;
  path: GeoPath;
  onChange: (value: TravelChoice) => void;
}

export function TravelPicker({ value, path, onChange }: Props) {
  return (
    <fieldset className="flex self-start rounded-lg bg-tint p-0.5">
      <legend className="sr-only">Travel by</legend>
      {TRAVEL_CHOICES.map((choice) => {
        const fits = choiceFits(choice, path);
        return (
          <label
            key={choice}
            title={fits ? choiceLabel(choice) : `${choiceLabel(choice)}: the points are too far apart`}
            className="flex min-h-10 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium text-muted has-checked:bg-panel has-checked:text-ink has-checked:shadow-sm has-disabled:cursor-not-allowed has-disabled:opacity-40 has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="travel"
              className="sr-only"
              checked={value === choice}
              disabled={!fits}
              onChange={() => {
                if (isTravelChoice(choice)) onChange(choice);
              }}
            />
            {choiceLabel(choice)}
          </label>
        );
      })}
    </fieldset>
  );
}
