import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    try {
      const data = await apiRequest('/api/auth/me');
      setOrganization(data.organization);
    } catch {
      setOrganization(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshMe();
  }, []);

  const login = async (email, password) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    setOrganization(data.organization);
    return data.organization;
  };

  const signup = async (formData) => {
    const data = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: formData
    });
    setOrganization(data.organization);
    return data.organization;
  };

  const logout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setOrganization(null);
  };

  return (
    <AuthContext.Provider value={{ organization, loading, login, signup, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
