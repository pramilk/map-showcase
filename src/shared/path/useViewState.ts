import { useEffect, useState } from 'react';
import type { TravelChoice } from './travelChoice';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState, type ViewState } from './viewState';

const ADDRESS_DELAY_MS = 150;

/** View state kept in the URL fragment. `ready` turns true once the fragment has been read. */
export function useViewState(defaultMode: TravelChoice) {
  const [state, setState] = useState<ViewState>({ ...DEFAULT_VIEW_STATE, mode: defaultMode });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setState(decodeViewState(window.location.hash, defaultMode));
    read();
    setReady(true);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [defaultMode]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const fragment = encodeViewState(state, defaultMode);
      const { pathname, search } = window.location;
      window.history.replaceState(null, '', `${pathname}${search}${fragment && `#${fragment}`}`);
    }, ADDRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, state, defaultMode]);

  return { state, setState, ready };
}
