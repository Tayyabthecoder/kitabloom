import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import {
  apiClient,
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler,
} from '@/api/client';
import type { ApiEnvelope, User, UserPreferences } from '@/types';

export type AuthModalMode = 'login' | 'register';

interface AuthSessionPayload {
  user: User;
  accessToken: string;
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  googleEnabled: boolean;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  loginWithGoogle: (idToken: string) => Promise<User>;
  logout: () => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences> & { name?: string }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const rawGoogleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';
const googleEnabled =
  Boolean(rawGoogleClientId) && rawGoogleClientId !== 'your_google_oauth_client_id';

function AuthStateProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setAccessToken(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await refreshAccessToken();
        if (token && active) {
          const meRes = await apiClient.get<ApiEnvelope<{ user: User }>>('/auth/me');
          if (active && meRes.data?.data?.user) {
            setUser(meRes.data.data.user);
          }
        }
      } catch {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const applySession = useCallback((payload: AuthSessionPayload): User => {
    setAccessToken(payload.accessToken);
    setUser(payload.user);
    setAuthModalOpen(false);
    return payload.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiClient.post<ApiEnvelope<AuthSessionPayload>>('/auth/login', {
        email,
        password,
      });
      return applySession(res.data.data);
    },
    [applySession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiClient.post<ApiEnvelope<AuthSessionPayload>>('/auth/register', {
        name,
        email,
        password,
      });
      return applySession(res.data.data);
    },
    [applySession],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await apiClient.post<ApiEnvelope<AuthSessionPayload>>('/auth/google', {
        idToken,
      });
      return applySession(res.data.data);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Clear client state even if network request fails
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const updatePreferences = useCallback(
    async (updates: Partial<UserPreferences> & { name?: string }) => {
      const res = await apiClient.patch<ApiEnvelope<{ user: User }>>(
        '/auth/preferences',
        updates,
      );
      setUser(res.data.data.user);
      return res.data.data.user;
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isLoading,
      googleEnabled,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      setAuthModalMode,
      login,
      register,
      loginWithGoogle,
      logout,
      updatePreferences,
    }),
    [
      user,
      isLoading,
      authModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      login,
      register,
      loginWithGoogle,
      logout,
      updatePreferences,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!googleEnabled) {
    return <AuthStateProvider>{children}</AuthStateProvider>;
  }

  return (
    <GoogleOAuthProvider clientId={rawGoogleClientId}>
      <AuthStateProvider>{children}</AuthStateProvider>
    </GoogleOAuthProvider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
