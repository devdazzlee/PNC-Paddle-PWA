'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { unsubscribeFromPush } from '@/lib/pwa';

const AuthContext = createContext(null);
const CHANNEL_NAME = 'pnc-auth';
const FOCUS_RECHECK_MS = 30_000;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Resolves to the player, to null when logged out (401), and throws when the server can't be reached.
async function fetchMe() {
  const response = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('session_check_failed');
  const data = await response.json().catch(() => null);
  if (!data) throw new Error('session_check_failed');
  return data.player || null;
}

/*
 * status:  loading | authenticated | unauthenticated | error (server unreachable on first check)
 * reason:  why the player is logged out: 'logout' (they clicked Logout), 'expired' (the session
 *          ended on the server), or null. RequireAuth uses it to choose the login page message.
 */
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ status: 'loading', player: null, reason: null });
  const [signingOut, setSigningOut] = useState(false);

  const statusRef = useRef('loading');
  // Bumped on every change, so a slow session check can't overwrite a newer login or logout.
  const epochRef = useRef(0);
  const signingOutRef = useRef(false);
  const lastCheckRef = useRef(0);
  const channelRef = useRef(null);

  const commit = useCallback((status, player = null, reason = null) => {
    epochRef.current += 1;
    statusRef.current = status;
    setAuth({ status, player, reason });
  }, []);

  const applyPlayer = useCallback((player, reason = null) => {
    if (player) commit('authenticated', player);
    else commit('unauthenticated', null, reason);
  }, [commit]);

  const broadcast = useCallback((message) => {
    try {
      channelRef.current?.postMessage(message);
    } catch {
      // Other tabs catch up on their next session check.
    }
  }, []);

  const checkSession = useCallback(async ({ retry = false } = {}) => {
    const epoch = epochRef.current;
    lastCheckRef.current = Date.now();
    for (let attempt = 0; ; attempt += 1) {
      try {
        const next = await fetchMe();
        if (epoch !== epochRef.current || signingOutRef.current) return;
        if (next) {
          applyPlayer(next);
        } else if (statusRef.current !== 'unauthenticated') {
          applyPlayer(null, statusRef.current === 'authenticated' ? 'expired' : null);
        }
        return;
      } catch {
        if (retry && attempt === 0) {
          await wait(800);
          continue;
        }
        // A failed background check keeps the current state. Only the first check can end in error.
        if (epoch === epochRef.current && (statusRef.current === 'loading' || statusRef.current === 'error')) {
          commit('error');
        }
        return;
      }
    }
  }, [applyPlayer, commit]);

  // First session check.
  useEffect(() => {
    checkSession({ retry: true });
  }, [checkSession]);

  // Stay in sync with other tabs, the back button (bfcache) and a tab coming back into view.
  useEffect(() => {
    let channel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const type = event.data?.type;
        if (type === 'logout') applyPlayer(null, event.data.reason || 'logout');
        if (type === 'login') checkSession();
      };
      channelRef.current = channel;
    }

    const onPageShow = (event) => {
      if (event.persisted) checkSession();
    };
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (statusRef.current === 'loading') return;
      if (Date.now() - lastCheckRef.current < FOCUS_RECHECK_MS) return;
      checkSession();
    };

    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      channel?.close();
      channelRef.current = null;
    };
  }, [applyPlayer, checkSession]);

  const retry = useCallback(() => {
    commit('loading');
    return checkSession({ retry: true });
  }, [checkSession, commit]);

  // For signup and password reset, where the server already set the session cookie.
  const startSession = useCallback((player) => {
    applyPlayer(player);
    broadcast({ type: 'login' });
  }, [applyPlayer, broadcast]);

  const login = useCallback(async (email, password) => {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.player) {
      return { ok: false, status: response.status, data };
    }
    startSession(data.player);
    return { ok: true, status: response.status, data };
  }, [startSession]);

  const logout = useCallback(async ({ reason = 'logout' } = {}) => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      // Push cleanup needs the session cookie, so it runs first. It never holds logout up for long.
      await Promise.race([unsubscribeFromPush().catch(() => {}), wait(2500)]);
      // The UI changes only after the server has cleared the cookie. Doing it earlier
      // navigated away before the request was sent, and the next page found the session still alive.
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await fetch('/api/logout', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
          });
          if (response.ok) break;
        } catch {
          // Retry once, then sign out locally anyway.
        }
      }
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
      applyPlayer(null, reason);
      broadcast({ type: 'logout', reason });
    }
  }, [applyPlayer, broadcast]);

  const value = useMemo(
    () => ({
      player: auth.player,
      status: auth.status,
      reason: auth.reason,
      ready: auth.status !== 'loading',
      isAuthenticated: auth.status === 'authenticated',
      signingOut,
      login,
      logout,
      retry,
      startSession,
      refreshAuth: checkSession,
      setPlayer: applyPlayer,
    }),
    [auth, signingOut, login, logout, retry, startSession, checkSession, applyPlayer],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
