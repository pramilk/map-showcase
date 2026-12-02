import { useCallback } from 'react';
import type { BasemapId } from '../map/basemaps';
import { useFragmentState } from '../url/useFragmentState';
import type { TravelChoice } from './travelChoice';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState, type ViewState } from './viewState';

/** The view of a path tool, kept in the URL fragment. */
export function useViewState(defaultMode: TravelChoice, defaultBasemap: BasemapId) {
  const decode = useCallback(
    (fragment: string) => decodeViewState(fragment, defaultMode, defaultBasemap),
    [defaultMode, defaultBasemap],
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
