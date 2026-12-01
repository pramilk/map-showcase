// The page address: ex=1 or data=…, with by=jenks&n=5&pal=viridis&rev=1&proj=robinson&title=….
import { projectionById } from '../../../shared/projections/mapProjections';
import { CHOROPLETH_EXAMPLE, type ClassMethod, isClassMethod, PALETTES, paletteById } from './choropleth';

/** Data up to this long is kept in the address; longer data would make links that break. */
export const MAX_LINKED_LENGTH = 2000;
export const MIN_CLASSES = 3;
export const MAX_CLASSES = 9;

export interface ChoroplethViewState {
  text: string;
  method: ClassMethod;
  classes: number;
  palette: string;
  reverse: boolean;
  projection: string;
  title: string;
}

export const EMPTY_CHOROPLETH: ChoroplethViewState = {
  text: '',
  method: 'quantile',
  classes: 5,
  palette: PALETTES[0]?.id ?? '',
  reverse: false,
  projection: 'equal-earth',
  title: '',
};

export function decodeChoroplethView(fragment: string): ChoroplethViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const method = params.get('by');
  const classes = Number(params.get('n'));
  return {
    text: params.get('ex') === '1' ? CHOROPLETH_EXAMPLE : (params.get('data') ?? ''),
    method: isClassMethod(method) ? method : EMPTY_CHOROPLETH.method,
    classes:
      Number.isInteger(classes) && classes >= MIN_CLASSES && classes <= MAX_CLASSES
        ? classes
        : EMPTY_CHOROPLETH.classes,
    palette: paletteById(params.get('pal') ?? '')?.id ?? EMPTY_CHOROPLETH.palette,
    reverse: params.get('rev') === '1',
    projection: projectionById(params.get('proj') ?? '')?.id ?? EMPTY_CHOROPLETH.projection,
    title: (params.get('title') ?? '').slice(0, 120),
  };
}

export function encodeChoroplethView(state: ChoroplethViewState): string {
  const { text, method, classes, palette, reverse, projection, title } = state;
  const params = new URLSearchParams();
  if (text === CHOROPLETH_EXAMPLE) params.set('ex', '1');
  else if (text && text.length <= MAX_LINKED_LENGTH) params.set('data', text);
  if (method !== EMPTY_CHOROPLETH.method) params.set('by', method);
  if (classes !== EMPTY_CHOROPLETH.classes) params.set('n', String(classes));
  if (palette !== EMPTY_CHOROPLETH.palette) params.set('pal', palette);
  if (reverse) params.set('rev', '1');
  if (projection !== EMPTY_CHOROPLETH.projection) params.set('proj', projection);
  if (title) params.set('title', title);
  return params.toString();
}
