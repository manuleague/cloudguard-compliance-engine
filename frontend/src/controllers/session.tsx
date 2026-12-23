import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createApi, type Api } from '../api/consumers';
import { ApiError } from '../api/httpClient';
import type { UserDto } from '../model/dto';

const STORAGE_KEY = 'cloudguard.user';

interface SessionState {
  user: UserDto | undefined;
  api: Api;
  /** Adevărat cât timp se verifică utilizatorul salvat de la vizita anterioară. */
  restoring: boolean;
  login: (username: string) => Promise<void>;
  logout: () => void;
}

const SessionContext = createContext<SessionState | undefined>(undefined);

/** Controllerul de sesiune: cine este utilizatorul și consumatorii REST care trimit identitatea lui. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto>();
  const [restoring, setRestoring] = useState(() => localStorage.getItem(STORAGE_KEY) !== null);
  const username = user?.username;
  const api = useMemo(() => createApi(username), [username]);

  const login = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!/^[A-Za-z0-9._-]+$/.test(trimmed)) {
      throw new ApiError(401, 'Scrie numele de utilizator, fără spații sau diacritice');
    }
    const found = await createApi(trimmed).users.me();
    localStorage.setItem(STORAGE_KEY, found.username);
    setUser(found);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(undefined);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return;
    login(saved)
      .catch((error: unknown) => {
        // Un server oprit nu înseamnă că utilizatorul nu mai există: îl uităm doar la 401.
        if (error instanceof ApiError && error.status === 401) localStorage.removeItem(STORAGE_KEY);
      })
      .finally(() => setRestoring(false));
  }, [login]);

  const value = useMemo(() => ({ user, api, restoring, login, logout }), [user, api, restoring, login, logout]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession se folosește doar în SessionProvider');
  return session;
}

/** Pentru paginile de după autentificare, unde utilizatorul există sigur. */
export function useAuthenticated(): { user: UserDto; api: Api } {
  const { user, api } = useSession();
  if (!user) throw new Error('Pagina cere un utilizator autentificat');
  return { user, api };
}
