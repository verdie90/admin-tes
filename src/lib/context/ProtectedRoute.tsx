import { ReactNode } from 'react';
import { useAuth } from './useAuthContext';
import { Permission } from '../rbac/permissions';

interface ProtectedRouteProps {
  children: ReactNode;
  permission?: Permission;
  permissions?: Permission[];
  requireAll?: boolean;
  fallback?: ReactNode;
}

/**
 * ProtectedRoute Component
 *
 * @param children - Component to render if authorized
 * @param permission - Single permission required
 * @param permissions - Array of permissions
 * @param requireAll - If true, all permissions are required. If false, any permission is sufficient
 * @param fallback - Component to render if not authorized
 */
export function ProtectedRoute({
  children,
  permission,
  permissions: permissionsArray,
  requireAll = false,
  fallback,
}: ProtectedRouteProps) {
  const { user, hasPermission, hasAllPermissions, hasAnyPermission } = useAuth();

  if (!user) {
    return fallback || <div>Access Denied: Not authenticated</div>;
  }

  let isAuthorized = true;

  if (permission) {
    isAuthorized = hasPermission(permission);
  } else if (permissionsArray && permissionsArray.length > 0) {
    isAuthorized = requireAll
      ? hasAllPermissions(permissionsArray)
      : hasAnyPermission(permissionsArray);
  }

  if (!isAuthorized) {
    return fallback || <div>Access Denied: Insufficient permissions</div>;
  }

  return <>{children}</>;
}
