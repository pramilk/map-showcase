import { useCallback } from 'react';
import type { BasemapId } from '../map/basemaps';
import { useFragmentState } from '../url/useFragmentState';
import type { TravelChoice } from './travelChoice';
import { readTravelChoice } from './travelPreference';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState, type ViewState } from './viewState';

/**
 * The view of a path tool, kept in the URL fragment. With `rememberAs`, a page opened without points starts with the
 * way of travelling last chosen in that tool.
 */
export function useViewState(defaultMode: TravelChoice, defaultBasemap: BasemapId, rememberAs?: string) {
  const decode = useCallback(
    (fragment: string) =>
      decodeViewState(fragment, defaultMode, defaultBasemap, rememberAs ? readTravelChoice(rememberAs) : null),
    [defaultMode, defaultBasemap, rememberAs],
  );
  const encode = useCallback(
    (state: ViewState) => encodeViewState(state, defaultMode, defaultBasemap),
    [defaultMode, defaultBasemap],
  );
  return useFragmentState<ViewState>(
    { ...DEFAULT_VIEW_STATE, mode: defaultMode, basemap: defaultBasemap },
    decode,
    encode,
  );
}
