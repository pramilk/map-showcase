export interface PopupListItem {
  chip: { label: string; color: string; ink: string };
  text: string;
  detail: string;
  /** The detail is live data: marked with a pulsing dot. */
  live?: boolean;
  /** A word on the detail, such as "3 min late", in the colour of its tone. */
  status?: { text: string; tone: 'good' | 'warning' };
}

/** What a popup on the map says: a heading and labelled values, and optionally more. */
export interface PopupContent {
  title: string;
  rows: readonly (readonly [label: string, value: string])[];
  /** A large value under the heading, such as "46 min", with a few words after it. */
  lead?: { value: string; caption: string };
  /** Coloured pills in a row, joined by chevrons: the lines of a journey, say. */
  chips?: readonly { label: string; color: string; ink: string }[];
  /** Rows that each start with a pill, such as the lines leaving a stop: what it is, and a muted line under it. */
  list?: readonly PopupListItem[];
  /** The heading is marked as live data, as it is now. */
  live?: boolean;
  /** A short muted line at the bottom. */
  note?: string;
}
