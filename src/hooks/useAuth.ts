import { useCallback, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from '../firebase/client';

export interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  showOpenInBrowserHint: boolean;
  standaloneUrl: string;
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  clearError: () => void;
}

function getNormalizedStandaloneUrl(): string {
  if (typeof window === 'undefined') return 'http://localhost:8080';
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOpenInBrowserHint, setShowOpenInBrowserHint] = useState(false);

  const standaloneUrl = getNormalizedStandaloneUrl();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.location.hostname === '127.0.0.1') {
        const nextUrl = new URL(window.location.href);
        nextUrl.hostname = 'localhost';
        window.location.replace(nextUrl.toString());
        return;
      }
      if (window.self !== window.top) {
        setShowOpenInBrowserHint(true);
      }
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
      const nextUrl = new URL(window.location.href);
      nextUrl.hostname = 'localhost';
      window.location.replace(nextUrl.toString());
      return null;
    }

    setError(null);
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    try {
      const credential = await signInWithPopup(auth, provider);
      setShowOpenInBrowserHint(false);
      return credential.user;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowOpenInBrowserHint(true);
        setError('無法在目前視窗開啟 Google 登入彈窗，請改用新分頁開啟後登入。');
      } else {
        setError(
          err instanceof Error ? err.message : 'Google 登入失敗，請稍後再試。',
        );
      }
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    await signOut(getFirebaseAuth());
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    user,
    loading,
    error,
    showOpenInBrowserHint,
    standaloneUrl,
    signInWithGoogle,
    logout,
    clearError,
  };
}
