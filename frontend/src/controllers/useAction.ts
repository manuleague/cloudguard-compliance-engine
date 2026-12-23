import { useCallback, useRef, useState } from 'react';

export interface Action {
  busy: boolean;
  error: unknown;
  success: string | undefined;
  /** Rulează operația; întoarce true dacă a reușit. */
  run: (operation: () => Promise<string | void>) => Promise<boolean>;
}

/** O operație pornită de utilizator: blochează dublul click și păstrează mesajul de succes sau eroarea. */
export function useAction(): Action {
  const [state, setState] = useState<{ busy: boolean; error?: unknown; success?: string }>({ busy: false });
  const running = useRef(false);

  const run = useCallback(async (operation: () => Promise<string | void>) => {
    if (running.current) return false;
    running.current = true;
    setState({ busy: true });
    try {
      const success = await operation();
      setState({ busy: false, success: success ?? undefined });
      return true;
    } catch (error) {
      setState({ busy: false, error });
      return false;
    } finally {
      running.current = false;
    }
  }, []);

  return { busy: state.busy, error: state.error, success: state.success, run };
}
