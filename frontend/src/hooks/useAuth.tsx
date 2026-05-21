import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User, AuthState } from '../types';
import { authApi } from '../services/api';

interface AuthContextType extends AuthState {
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
  });

  useEffect(() => {
    const token = localStorage.getItem('cloudvault_token');
    const userStr = localStorage.getItem('cloudvault_user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        setState({ user, token, isAuthenticated: true });
      } catch {
        localStorage.clear();
      }
    }
  }, []);

  const login = async (username: string, password: string) => {
    const data = await authApi.login(username, password);
    localStorage.setItem('cloudvault_token', data.access_token);
    localStorage.setItem('cloudvault_user', JSON.stringify(data.user));
    setState({ user: data.user, token: data.access_token, isAuthenticated: true });
  };

  const register = async (username: string, email: string, password: string) => {
    const data = await authApi.register(username, email, password);
    localStorage.setItem('cloudvault_token', data.access_token);
    localStorage.setItem('cloudvault_user', JSON.stringify(data.user));
    setState({ user: data.user, token: data.access_token, isAuthenticated: true });
  };

  const logout = () => {
    localStorage.removeItem('cloudvault_token');
    localStorage.removeItem('cloudvault_user');
    setState({ user: null, token: null, isAuthenticated: false });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
