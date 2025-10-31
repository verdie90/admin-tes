import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../auth/types';
import { UserRole, Permission, rolePermissions } from '../rbac/permissions';
import { login as firebaseLogin, getUserById } from '../auth/authService';

interface AuthContextType {
  user: (User & { permissions: Permission[] }) | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  hasAllPermissions: (permissions: Permission[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<(User & { permissions: Permission[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Restore user from session storage on mount
  useEffect(() => {
    const storedUser = sessionStorage.getItem('auth_user');
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser);
        const permissions = rolePermissions[userData.role as UserRole];
        setUser({ ...userData, permissions });
      } catch {
        sessionStorage.removeItem('auth_user');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await firebaseLogin({ email, password });

      if (!response.success || !response.user) {
        throw new Error(response.message || 'Login failed');
      }

      const permissions = rolePermissions[response.user.role as UserRole];
      const userWithPermissions = { ...response.user, permissions };

      sessionStorage.setItem('auth_user', JSON.stringify(userWithPermissions));
      setUser(userWithPermissions);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    // Clear auth storage
    sessionStorage.removeItem('auth_user');
    
    // Clear session storage
    try {
      sessionStorage.removeItem('sessionId');
      localStorage.removeItem('sessionId');
      sessionStorage.removeItem('userId');
      localStorage.removeItem('userId');
    } catch (err) {
      console.warn('Error clearing session storage:', err);
    }
    
    setUser(null);
    setError(null);
  };

  const hasPermission = (permission: Permission): boolean => {
    if (!user) return false;
    return user.permissions.includes(permission);
  };

  const hasAnyPermission = (permissions: Permission[]): boolean => {
    if (!user) return false;
    return permissions.some((p) => user.permissions.includes(p));
  };

  const hasAllPermissions = (permissions: Permission[]): boolean => {
    if (!user) return false;
    return permissions.every((p) => user.permissions.includes(p));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        logout,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
