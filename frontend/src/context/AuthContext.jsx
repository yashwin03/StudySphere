import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/api';

function authErrorMessage(error, fallback) {
  const detail = error.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg).filter(Boolean).join(' ') || fallback;
  return fallback;
}

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('studysphere_user');
    try {
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('studysphere_token') || null);
  const [loading, setLoading] = useState(true);

  // Validate token and load user profile on startup
  useEffect(() => {
    const initializeAuth = async () => {
      if (token) {
        try {
          const profileRes = await authService.getProfile();
          if (profileRes.success && profileRes.data) {
            setUser(profileRes.data);
            localStorage.setItem('studysphere_user', JSON.stringify(profileRes.data));
          }
        } catch (err) {
          console.error('Failed to restore session:', err);
          logout();
        }
      }
      setLoading(false);
    };

    initializeAuth();
  }, []);

  const login = async (email, password) => {
    try {
      const response = await authService.login(email, password);
      if (response.success && response.data) {
        const { access_token, user: userData } = response.data;
        setToken(access_token);
        setUser(userData);
        localStorage.setItem('studysphere_token', access_token);
        localStorage.setItem('studysphere_user', JSON.stringify(userData));

        // Fetch full profile (includes academic metadata if any)
        try {
          const fullProfile = await authService.getProfile();
          if (fullProfile.success && fullProfile.data) {
            setUser(fullProfile.data);
            localStorage.setItem('studysphere_user', JSON.stringify(fullProfile.data));
          }
        } catch (profileErr) {
          // Ignore if full profile fails, basic user data is stored
        }

        return { success: true };
      }
      return { success: false, error: response.message || 'Login failed' };
    } catch (err) {
      const message = authErrorMessage(err, 'Invalid email or password');
      return { success: false, error: message };
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await authService.register(name, email, password);
      if (response.success) {
        // Automatically login after successful registration
        return await login(email, password);
      }
      return { success: false, error: response.message || 'Registration failed' };
    } catch (err) {
      const message = authErrorMessage(err, 'Registration failed. Email may already be in use.');
      return { success: false, error: message };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('studysphere_token');
    localStorage.removeItem('studysphere_user');
  };

  const refreshUser = async () => {
    try {
      const response = await authService.getProfile();
      if (response.success && response.data) {
        setUser(response.data);
        localStorage.setItem('studysphere_user', JSON.stringify(response.data));
      }
    } catch (err) {
      console.error('Error refreshing profile:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
