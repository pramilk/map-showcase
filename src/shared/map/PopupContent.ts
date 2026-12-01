/** What a popup on the map says: a heading and labelled values. */
export interface PopupContent {
  title: string;
  rows: readonly (readonly [label: string, value: string])[];
}
