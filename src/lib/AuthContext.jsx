import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api('/auth/me');
      setUser(user);
      return user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({
      user,
      loading,
      isPro: !!user?.isPro,
      isAdmin: !!user?.isAdmin,
      refresh,
      login: async (email, password) => setUser((await api('/auth/login', { method: 'POST', body: { email, password } })).user),
      adminLogin: async (email, password) => setUser((await api('/auth/admin-login', { method: 'POST', body: { email, password } })).user),
      register: async (name, email, password) => setUser((await api('/auth/register', { method: 'POST', body: { name, email, password } })).user),
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => {});
        setUser(null);
      },
    }),
    [user, loading, refresh]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
