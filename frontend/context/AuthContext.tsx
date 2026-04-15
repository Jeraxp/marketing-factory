import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { RegisterPayload, User, getMe, login as loginApi, register as registerApi } from '../services/auth';
import { AUTH0_AUDIENCE, AUTH0_CLAIMS_NAMESPACE, AUTH_MODE, AuthMode, hasAuth0Config } from '../config/auth';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  authMode: AuthMode;
  login: (email?: string, password?: string) => Promise<string | null>;
  register: (data?: RegisterPayload) => Promise<string | null>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapAuth0Role(auth0User: Record<string, any> | null | undefined) {
  if (!auth0User) return 'taskdunner';

  const roleDirect = auth0User[`${AUTH0_CLAIMS_NAMESPACE}/role`];
  if (typeof roleDirect === 'string' && roleDirect.trim()) return roleDirect;

  const roles = auth0User[`${AUTH0_CLAIMS_NAMESPACE}/roles`];
  if (Array.isArray(roles) && roles.length > 0) {
    return String(roles[0]);
  }

  if (typeof auth0User.role === 'string' && auth0User.role.trim()) return auth0User.role;
  return 'taskdunner';
}

function mapAuth0Company(auth0User: Record<string, any> | null | undefined) {
  if (!auth0User) return undefined;
  const claim = auth0User[`${AUTH0_CLAIMS_NAMESPACE}/company_name`];
  if (typeof claim === 'string' && claim.trim()) return claim;
  return undefined;
}

function mapAuth0UserToAppUser(auth0User: Record<string, any> | null | undefined): User | null {
  if (!auth0User || !auth0User.email) return null;

  return {
    id: String(auth0User.sub || auth0User.email),
    email: String(auth0User.email),
    name: String(auth0User.name || auth0User.nickname || auth0User.email),
    role: mapAuth0Role(auth0User),
    company_name: mapAuth0Company(auth0User),
    cpf_cnpj: undefined,
    phone: undefined,
    task_coins: 0,
    plan: 'FREE'
  };
}

const LocalAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('taskdun_token'));
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    if (!token) {
      setUser(null);
      return;
    }

    try {
      const response = await getMe(token);
      if (response.success) {
        setUser(response.user);
      } else {
        setUser(null);
        setToken(null);
        localStorage.removeItem('taskdun_token');
      }
    } catch (error) {
      console.error('Failed to refresh user', error);
      setUser(null);
      setToken(null);
      localStorage.removeItem('taskdun_token');
    }
  };

  useEffect(() => {
    const loadUser = async () => {
      await refreshUser();
      setIsLoading(false);
    };

    void loadUser();
  }, [token]);

  const login = async (email?: string, password?: string) => {
    if (!email || !password) return 'Email e senha são obrigatórios';

    try {
      const response = await loginApi(email, password);
      if (response.success && response.token) {
        setToken(response.token);
        setUser(response.user);
        localStorage.setItem('taskdun_token', response.token);
        return null;
      }
      return response.error || 'Login falhou';
    } catch (error: any) {
      return error.message || 'Erro ao conectar com servidor';
    }
  };

  const register = async (data?: RegisterPayload) => {
    if (!data) return 'Dados de cadastro não informados';

    try {
      const response = await registerApi(data);
      if (response.success) return null;
      return response.error || 'Registro falhou';
    } catch (error: any) {
      return error.message || 'Erro ao conectar com servidor';
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('taskdun_token');
  };

  const value = useMemo<AuthContextType>(() => ({
    user,
    token,
    isLoading,
    authMode: 'local',
    login,
    register,
    logout,
    refreshUser,
    isAuthenticated: !!user
  }), [user, token, isLoading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const Auth0BridgeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user: auth0User,
    isAuthenticated: auth0IsAuthenticated,
    isLoading: auth0IsLoading,
    loginWithRedirect,
    logout: auth0Logout,
    getAccessTokenSilently
  } = useAuth0();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('taskdun_token'));
  const [isSyncing, setIsSyncing] = useState(true);

  const syncSession = async () => {
    if (!auth0IsAuthenticated) {
      setUser(null);
      setToken(null);
      localStorage.removeItem('taskdun_token');
      setIsSyncing(false);
      return;
    }

    try {
      const accessToken = await getAccessTokenSilently({
        authorizationParams: AUTH0_AUDIENCE ? { audience: AUTH0_AUDIENCE } : undefined
      });

      setToken(accessToken);
      localStorage.setItem('taskdun_token', accessToken);

      const me = await getMe(accessToken);
      if (me.success && me.user) {
        setUser(me.user);
      } else {
        setUser(mapAuth0UserToAppUser(auth0User as Record<string, any>));
      }
    } catch (error) {
      console.error('Auth0 sync failed:', error);
      setUser(mapAuth0UserToAppUser(auth0User as Record<string, any>));
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    void syncSession();
  }, [auth0IsAuthenticated, auth0User?.sub]);

  const refreshUser = async () => {
    setIsSyncing(true);
    await syncSession();
  };

  const login = async () => {
    try {
      await loginWithRedirect();
      return null;
    } catch (error: any) {
      return error?.message || 'Falha ao iniciar login Auth0';
    }
  };

  const register = async () => {
    try {
      await loginWithRedirect({
        authorizationParams: {
          screen_hint: 'signup'
        }
      });
      return null;
    } catch (error: any) {
      return error?.message || 'Falha ao iniciar cadastro Auth0';
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('taskdun_token');
    auth0Logout({
      logoutParams: {
        returnTo: window.location.origin
      }
    });
  };

  const value = useMemo<AuthContextType>(() => ({
    user,
    token,
    isLoading: auth0IsLoading || isSyncing,
    authMode: 'auth0',
    login,
    register,
    logout,
    refreshUser,
    isAuthenticated: !!user
  }), [user, token, auth0IsLoading, isSyncing]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  if (AUTH_MODE === 'auth0' && hasAuth0Config()) {
    return <Auth0BridgeProvider>{children}</Auth0BridgeProvider>;
  }
  return <LocalAuthProvider>{children}</LocalAuthProvider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
