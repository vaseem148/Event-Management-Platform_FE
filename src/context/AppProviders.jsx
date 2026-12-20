import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, setToken, getToken } from '../lib/api.js';

/* ---------------------------------------------------------------- theme --- */

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('ems-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }),
    [theme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/* --------------------------------------------------------------- toasts --- */

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const push = useCallback(
    (message, tone = 'info', ttl = 4200) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      timers.current.set(id, setTimeout(() => dismiss(id), ttl));
      return id;
    },
    [dismiss],
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const value = useMemo(
    () => ({
      toasts,
      dismiss,
      toast: {
        success: (m) => push(m, 'success'),
        error: (m) => push(m, 'error', 6000),
        info: (m) => push(m, 'info'),
        warn: (m) => push(m, 'warn', 5000),
      },
    }),
    [toasts, dismiss, push],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

/* ------------------------------------------------------------------ auth --- */

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setBooting(false);
      return;
    }
    const controller = new AbortController();
    let live = true;

    api.auth
      .me(controller.signal)
      .then(({ user: me }) => {
        if (live) setUser(me);
      })
      .catch((err) => {
        // An abort means StrictMode re-ran this effect, not a bad token —
        // clearing it here would sign the user out on every dev reload.
        if (live && err.name !== 'AbortError') setToken(null);
      })
      .finally(() => {
        if (live) setBooting(false);
      });

    return () => {
      live = false;
      controller.abort();
    };
  }, []);

  const adopt = useCallback(({ token, user: me }) => {
    setToken(token);
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({
      user,
      booting,
      isAdmin: user?.role === 'admin',
      canManage: user?.role === 'admin' || user?.role === 'organizer',
      login: async (email, password) => adopt(await api.auth.login({ email, password })),
      register: async (payload) => adopt(await api.auth.register(payload)),
      updateProfile: async (payload) => {
        const { user: me } = await api.auth.updateMe(payload);
        setUser(me);
        return me;
      },
      logout: () => {
        setToken(null);
        setUser(null);
      },
    }),
    [user, booting, adopt],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AppProviders({ children }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
