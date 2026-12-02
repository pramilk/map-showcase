import type { BaseId, ColorGroup } from './styleModel';

export interface Palette {
  id: string;
  label: string;
  /** The base style the palette is made for; a dark palette on a light base would keep light details. */
  base: BaseId;
  colors: Record<ColorGroup, string>;
}

/** Ready-made sets of colours, one click each. */
export const PALETTES: readonly Palette[] = [
  {
    id: 'paper',
    label: 'Paper',
    base: 'positron',
    colors: {
      land: '#f4efe6',
      water: '#b9cdd6',
      parks: '#d6dfc4',
      buildings: '#e4dccd',
      roads: '#ffffff',
      boundaries: '#9a8f7d',
      labels: '#3b3a36',
    },
  },
  {
    id: 'midnight',
    label: 'Midnight',
    base: 'fiord',
    colors: {
      land: '#141c2b',
      water: '#0a0f1a',
      parks: '#1a2b2b',
      buildings: '#202b40',
      roads: '#3a4a6b',
      boundaries: '#5c6f99',
      labels: '#e3e9f5',
    },
  },
  {
    id: 'sepia',
    label: 'Sepia',
    base: 'positron',
    colors: {
      land: '#e9dcc3',
      water: '#c9b896',
      parks: '#d8caa5',
      buildings: '#d2bf9a',
      roads: '#f6ecd6',
      boundaries: '#8a6d46',
      labels: '#4a3720',
    },
  },
  {
    id: 'forest',
    label: 'Forest',
    base: 'bright',
    colors: {
      land: '#e8eddc',
      water: '#9ec5c9',
      parks: '#a9cb9b',
      buildings: '#d8dcc9',
      roads: '#fbfbf2',
      boundaries: '#6d8a63',
      labels: '#25392a',
    },
  },
  {
    id: 'blueprint',
    label: 'Blueprint',
    base: 'fiord',
    colors: {
      land: '#17407a',
      water: '#10305e',
      parks: '#1c4a86',
      buildings: '#2a5a9c',
      roads: '#8fb6ea',
      boundaries: '#b9d3f5',
      labels: '#f2f7ff',
    },
  },
  {
    id: 'mono',
    label: 'Greyscale',
    base: 'positron',
    colors: {
      land: '#ececec',
      water: '#cfcfcf',
      parks: '#dedede',
      buildings: '#d9d9d9',
      roads: '#ffffff',
      boundaries: '#8c8c8c',
      labels: '#2b2b2b',
    },
  },
];
