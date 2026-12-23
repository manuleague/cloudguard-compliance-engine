import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export interface Loader<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  reload: () => Promise<void>;
}

/** Încarcă date la afișarea paginii și când se schimbă `deps`; ignoră răspunsurile rămase în urmă. */
export function useLoader<T>(load: () => Promise<T>, deps: DependencyList): Loader<T> {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const request = ++latest.current;
    setState((previous) => ({ data: previous.data, loading: true }));
    try {
      const data = await load();
      if (request === latest.current) setState({ data, loading: false });
    } catch (error) {
      if (request === latest.current) setState({ error, loading: false });
    }
  }, deps);

  useEffect(() => {
    void run();
    return () => { latest.current++; };
  }, [run]);

  return { data: state.data, error: state.error, loading: state.loading, reload: run };
}
