// The page address: area=crimea&view=RU.
import { isViewpoint } from './disputedBorders';

export interface DisputedViewState {
  /** The chosen area's id. */
  area: string | null;
  /** The viewpoint's country code; "" is control on the ground. */
  view: string;
}

export const EMPTY_DISPUTED: DisputedViewState = { area: null, view: '' };

export function decodeDisputedView(fragment: string): DisputedViewState {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const area = params.get('area') ?? '';
  const view = params.get('view') ?? '';
  return { area: /^[a-z0-9-]{1,60}$/.test(area) ? area : null, view: isViewpoint(view) ? view : '' };
}

export function encodeDisputedView({ area, view }: DisputedViewState): string {
  const parts: string[] = [];
  if (area) parts.push(`area=${area}`);
  if (view) parts.push(`view=${view}`);
  return parts.join('&');
}
