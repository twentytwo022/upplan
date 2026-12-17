import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('upplan_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const boot = async () => {
      if (!token) { setLoading(false); return; }
      try {
        api.defaults.headers.common.Authorization = `Bearer ${token}`;
        const { data } = await api.get('/auth/me');
        if (active) setUser(data.user);
      } catch {
        localStorage.removeItem('upplan_token');
        delete api.defaults.headers.common.Authorization;
        if (active) { setToken(null); setUser(null); }
      } finally {
        if (active) setLoading(false);
      }
    };
    boot();
    return () => { active = false; };
  }, [token]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('upplan_token', data.token);
    api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('upplan_token', data.token);
    api.defaults.headers.common.Authorization = `Bearer ${data.token}`;
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('upplan_token');
    delete api.defaults.headers.common.Authorization;
    setToken(null);
    setUser(null);
  };

  const setPlan = (plan) => setUser((u) => (u ? { ...u, subscriptionPlan: plan } : u));

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, setPlan }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
