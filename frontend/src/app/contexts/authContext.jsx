import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { disconnectSocket } from '../services/socket';
import { getCapabilities, getDashboardRole, getRoleContext } from '../utils/permissions';

const AUTH_KEY = 'sfsu-marketplace-user';
const ROLE_KEY = 'sfsu-marketplace-dashboard-role';

const AuthContext = createContext(undefined);

function readStoredUser() {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(AUTH_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    localStorage.removeItem(AUTH_KEY);
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => readStoredUser());
  const [dashboardRole, setDashboardRoleState] = useState(() => (
    getDashboardRole(localStorage.getItem(ROLE_KEY))
  ));

  // Keep session in sync across browser tabs (StorageEvent fires only in other documents).
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === AUTH_KEY) {
        if (e.newValue == null) {
          setUser(null);
          setDashboardRoleState(getDashboardRole(null));
          return;
        }
        try {
          setUser(JSON.parse(e.newValue));
        } catch {
          setUser(null);
        }
        return;
      }
      if (e.key === ROLE_KEY) {
        setDashboardRoleState(getDashboardRole(e.newValue));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = (userData) => {
    setUser(userData);
    localStorage.setItem(AUTH_KEY, JSON.stringify(userData));
  };

  const logout = () => {
    disconnectSocket();
    setUser(null);
    localStorage.removeItem(AUTH_KEY);
    setDashboardRoleState('buyer');
    localStorage.removeItem(ROLE_KEY);
  };

  const setDashboardRole = useCallback((role) => {
    const normalizedRole = getDashboardRole(role);
    setDashboardRoleState(normalizedRole);
    localStorage.setItem(ROLE_KEY, normalizedRole);
  }, []);

  const updateUser = (userUpdate) => {
    if (!user) return;

    const updated = typeof userUpdate === 'string'
      ? { ...user, name: userUpdate }
      : { ...user, ...userUpdate };

    setUser(updated);
    localStorage.setItem(AUTH_KEY, JSON.stringify(updated));
  };

  const roleContext = useMemo(
    () => getRoleContext(user, dashboardRole),
    [user, dashboardRole]
  );

  const capabilities = useMemo(
    () => getCapabilities(roleContext),
    [roleContext]
  );

  const hasCapability = (capability) => Boolean(capabilities[capability]);

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        updateUser,
        isAdmin: roleContext.isAdmin,
        dashboardRole: roleContext.dashboardRole,
        setDashboardRole,
        roleContext,
        capabilities,
        hasCapability,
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
