export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  USER = 'user',
  VIEWER = 'viewer',
}

export enum Permission {
  // User Management
  CREATE_USER = 'create_user',
  READ_USER = 'read_user',
  UPDATE_USER = 'update_user',
  DELETE_USER = 'delete_user',
  MANAGE_ROLES = 'manage_roles',

  // Dashboard
  VIEW_DASHBOARD = 'view_dashboard',
  MANAGE_DASHBOARD = 'manage_dashboard',

  // Invoices
  CREATE_INVOICE = 'create_invoice',
  READ_INVOICE = 'read_invoice',
  UPDATE_INVOICE = 'update_invoice',
  DELETE_INVOICE = 'delete_invoice',
  EXPORT_INVOICE = 'export_invoice',

  // Forms
  CREATE_FORM = 'create_form',
  READ_FORM = 'read_form',
  UPDATE_FORM = 'update_form',
  DELETE_FORM = 'delete_form',

  // Tables/Data
  CREATE_DATA = 'create_data',
  READ_DATA = 'read_data',
  UPDATE_DATA = 'update_data',
  DELETE_DATA = 'delete_data',

  // Reports
  VIEW_REPORTS = 'view_reports',
  CREATE_REPORTS = 'create_reports',
  EXPORT_REPORTS = 'export_reports',

  // Settings
  MANAGE_SETTINGS = 'manage_settings',
  MANAGE_PERMISSIONS = 'manage_permissions',

  // Audit
  VIEW_AUDIT_LOG = 'view_audit_log',
}

// Role to Permission mapping
export const rolePermissions: Record<UserRole, Permission[]> = {
  [UserRole.ADMIN]: [
    // Admin has all permissions
    Permission.CREATE_USER,
    Permission.READ_USER,
    Permission.UPDATE_USER,
    Permission.DELETE_USER,
    Permission.MANAGE_ROLES,
    Permission.VIEW_DASHBOARD,
    Permission.MANAGE_DASHBOARD,
    Permission.CREATE_INVOICE,
    Permission.READ_INVOICE,
    Permission.UPDATE_INVOICE,
    Permission.DELETE_INVOICE,
    Permission.EXPORT_INVOICE,
    Permission.CREATE_FORM,
    Permission.READ_FORM,
    Permission.UPDATE_FORM,
    Permission.DELETE_FORM,
    Permission.CREATE_DATA,
    Permission.READ_DATA,
    Permission.UPDATE_DATA,
    Permission.DELETE_DATA,
    Permission.VIEW_REPORTS,
    Permission.CREATE_REPORTS,
    Permission.EXPORT_REPORTS,
    Permission.MANAGE_SETTINGS,
    Permission.MANAGE_PERMISSIONS,
    Permission.VIEW_AUDIT_LOG,
  ],
  [UserRole.MANAGER]: [
    // Manager can manage most operations but not user/role management
    Permission.VIEW_DASHBOARD,
    Permission.MANAGE_DASHBOARD,
    Permission.CREATE_INVOICE,
    Permission.READ_INVOICE,
    Permission.UPDATE_INVOICE,
    Permission.DELETE_INVOICE,
    Permission.EXPORT_INVOICE,
    Permission.CREATE_FORM,
    Permission.READ_FORM,
    Permission.UPDATE_FORM,
    Permission.DELETE_FORM,
    Permission.CREATE_DATA,
    Permission.READ_DATA,
    Permission.UPDATE_DATA,
    Permission.DELETE_DATA,
    Permission.VIEW_REPORTS,
    Permission.CREATE_REPORTS,
    Permission.EXPORT_REPORTS,
    Permission.READ_USER,
    Permission.VIEW_AUDIT_LOG,
  ],
  [UserRole.USER]: [
    // Regular user can view and create basic content
    Permission.READ_USER,
    Permission.VIEW_DASHBOARD,
    Permission.CREATE_INVOICE,
    Permission.READ_INVOICE,
    Permission.UPDATE_INVOICE,
    Permission.CREATE_FORM,
    Permission.READ_FORM,
    Permission.UPDATE_FORM,
    Permission.CREATE_DATA,
    Permission.READ_DATA,
    Permission.UPDATE_DATA,
    Permission.VIEW_REPORTS,
  ],
  [UserRole.VIEWER]: [
    // Viewer can only view content
    Permission.READ_USER,
    Permission.VIEW_DASHBOARD,
    Permission.READ_INVOICE,
    Permission.READ_FORM,
    Permission.READ_DATA,
    Permission.VIEW_REPORTS,
  ],
};

export interface RBACContext {
  userId: string;
  role: UserRole;
  permissions: Permission[];
}

export function hasPermission(
  context: RBACContext,
  permission: Permission
): boolean {
  return context.permissions.includes(permission);
}

export function hasAnyPermission(
  context: RBACContext,
  permissions: Permission[]
): boolean {
  return permissions.some((p) => context.permissions.includes(p));
}

export function hasAllPermissions(
  context: RBACContext,
  permissions: Permission[]
): boolean {
  return permissions.every((p) => context.permissions.includes(p));
}
