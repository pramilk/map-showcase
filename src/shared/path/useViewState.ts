import { useCallback } from 'react';
import { useFragmentState } from '../url/useFragmentState';
import type { TravelChoice } from './travelChoice';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState, type ViewState } from './viewState';

/** The view of a path tool, kept in the URL fragment. */
export function useViewState(defaultMode: TravelChoice) {
  const decode = useCallback((fragment: string) => decodeViewState(fragment, defaultMode), [defaultMode]);
  const encode = useCallback((state: ViewState) => encodeViewState(state, defaultMode), [defaultMode]);
  return useFragmentState<ViewState>({ ...DEFAULT_VIEW_STATE, mode: defaultMode }, decode, encode);
}
