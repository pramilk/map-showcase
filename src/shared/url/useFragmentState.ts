import { useEffect, useState } from 'react';

const ADDRESS_DELAY_MS = 150;

/**
 * State kept in the URL fragment, so the address recreates it. `ready` turns true once the fragment has been read.
 * Pass the same `decode` and `encode` functions on every render.
 */
export function useFragmentState<T>(initial: T, decode: (fragment: string) => T, encode: (state: T) => string) {
  const [state, setState] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => setState(decode(window.location.hash));
    read();
    setReady(true);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [decode]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const fragment = encode(state);
      const { pathname, search } = window.location;
      window.history.replaceState(null, '', `${pathname}${search}${fragment && `#${fragment}`}`);
    }, ADDRESS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ready, state, encode]);

  return { state, setState, ready };
}
