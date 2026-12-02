/** What a popup on the map says: a heading and labelled values, and optionally more. */
export interface PopupContent {
  title: string;
  rows: readonly (readonly [label: string, value: string])[];
  /** A large value under the heading, such as "46 min", with a few words after it. */
  lead?: { value: string; caption: string };
  /** Coloured pills in a row, joined by chevrons: the lines of a journey, say. */
  chips?: readonly { label: string; color: string; ink: string }[];
  /** A short muted line at the bottom. */
  note?: string;
}
