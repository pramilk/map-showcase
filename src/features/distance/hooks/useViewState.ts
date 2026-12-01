import { useEffect, useState } from 'react';
import { DEFAULT_VIEW_STATE, decodeViewState, encodeViewState, type ViewState } from '../domain/viewState';

/** View state kept in the URL fragment. `ready` turns true once the fragment has been read. */
export function useViewState() {
  const [state, setState] = useState<ViewState>(DEFAULT_VIEW_STATE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setState(decodeViewState(window.location.hash));
    read();
    setReady(true);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const fragment = encodeViewState(state);
    const { pathname, search } = window.location;
    window.history.replaceState(null, '', `${pathname}${search}${fragment && `#${fragment}`}`);
  }, [ready, state]);

  return { state, setState, ready };
}
