/**
 * Permission Service - Firestore CRUD Operations
 * Manages all permission-related operations including:
 * - CRUD operations for permissions
 * - Permission-role assignments
 * - Permission categorization
 * - Permission validation
 * - Statistics and analytics
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  writeBatch,
  QueryConstraint,
  DocumentReference,
  FieldValue,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore'
import { db } from '../firebase/config'

/**
 * Permission Data Interface
 */
export interface PermissionData {
  id?: string
  name: string
  code: string // Unique code like 'users.read', 'users.create'
  description: string
  category: 'user' | 'role' | 'permission' | 'settings' | 'reports' | 'system'
  icon?: string
  isActive: boolean
  assignedRoles: string[] // Array of role IDs
  assignedUsers?: string[] // Array of user IDs with direct permission
  metadata?: {
    module: string
    feature: string
    riskLevel: 'low' | 'medium' | 'high'
  }
  createdAt?: Timestamp
  updatedAt?: Timestamp
  createdBy?: string
  updatedBy?: string
}

/**
 * Permission Statistics Interface
 */
export interface PermissionStats {
  totalPermissions: number
  activePermissions: number
  inactivePermissions: number
  byCategory: Record<string, number>
  byRiskLevel: Record<string, number>
  rolesCount: number
  usersWithDirectPermissions: number
}

/**
 * Permission Response Interface
 */
export interface PermissionResponse {
  success: boolean
  message: string
  data?: PermissionData | PermissionData[] | PermissionStats
  error?: string
}

/**
 * Default Permissions - System core permissions
 */
export const DEFAULT_PERMISSIONS: PermissionData[] = [
  // User Management Permissions
  {
    name: 'View Users',
    code: 'users.read',
    description: 'View list of users and user details',
    category: 'user',
    icon: 'Eye',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Users',
      feature: 'Read',
      riskLevel: 'low',
    },
  },
  {
    name: 'Create Users',
    code: 'users.create',
    description: 'Create new user accounts',
    category: 'user',
    icon: 'Plus',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Users',
      feature: 'Create',
      riskLevel: 'medium',
    },
  },
  {
    name: 'Edit Users',
    code: 'users.update',
    description: 'Modify existing user details',
    category: 'user',
    icon: 'Edit',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Users',
      feature: 'Update',
      riskLevel: 'medium',
    },
  },
  {
    name: 'Delete Users',
    code: 'users.delete',
    description: 'Remove user accounts from system',
    category: 'user',
    icon: 'Trash',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Users',
      feature: 'Delete',
      riskLevel: 'high',
    },
  },
  {
    name: 'Manage User Roles',
    code: 'users.manage_roles',
    description: 'Assign and revoke user roles',
    category: 'user',
    icon: 'Shield',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Users',
      feature: 'Manage Roles',
      riskLevel: 'high',
    },
  },

  // Role Management Permissions
  {
    name: 'View Roles',
    code: 'roles.read',
    description: 'View list of roles and role details',
    category: 'role',
    icon: 'Eye',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Roles',
      feature: 'Read',
      riskLevel: 'low',
    },
  },
  {
    name: 'Create Roles',
    code: 'roles.create',
    description: 'Create new roles in the system',
    category: 'role',
    icon: 'Plus',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Roles',
      feature: 'Create',
      riskLevel: 'high',
    },
  },
  {
    name: 'Edit Roles',
    code: 'roles.update',
    description: 'Modify existing role configuration',
    category: 'role',
    icon: 'Edit',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Roles',
      feature: 'Update',
      riskLevel: 'high',
    },
  },
  {
    name: 'Delete Roles',
    code: 'roles.delete',
    description: 'Remove roles from system',
    category: 'role',
    icon: 'Trash',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Roles',
      feature: 'Delete',
      riskLevel: 'high',
    },
  },

  // Permission Management Permissions
  {
    name: 'View Permissions',
    code: 'permissions.read',
    description: 'View all available permissions',
    category: 'permission',
    icon: 'Eye',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Permissions',
      feature: 'Read',
      riskLevel: 'low',
    },
  },
  {
    name: 'Manage Permissions',
    code: 'permissions.manage',
    description: 'Create, edit, and delete permissions',
    category: 'permission',
    icon: 'Lock',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Permissions',
      feature: 'Manage',
      riskLevel: 'high',
    },
  },

  // Settings Permissions
  {
    name: 'View Settings',
    code: 'settings.read',
    description: 'View application settings',
    category: 'settings',
    icon: 'Eye',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Settings',
      feature: 'Read',
      riskLevel: 'low',
    },
  },
  {
    name: 'Edit Settings',
    code: 'settings.update',
    description: 'Modify application settings',
    category: 'settings',
    icon: 'Edit',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Settings',
      feature: 'Update',
      riskLevel: 'high',
    },
  },

  // Report Permissions
  {
    name: 'View Reports',
    code: 'reports.read',
    description: 'Access system reports and analytics',
    category: 'reports',
    icon: 'BarChart',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Reports',
      feature: 'Read',
      riskLevel: 'low',
    },
  },
  {
    name: 'Export Data',
    code: 'reports.export',
    description: 'Export reports and data',
    category: 'reports',
    icon: 'Download',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'Reports',
      feature: 'Export',
      riskLevel: 'medium',
    },
  },

  // System Permissions
  {
    name: 'System Administration',
    code: 'system.admin',
    description: 'Full system administration access',
    category: 'system',
    icon: 'Settings',
    isActive: true,
    assignedRoles: [],
    metadata: {
      module: 'System',
      feature: 'Admin',
      riskLevel: 'high',
    },
  },
]

/**
 * Get all permissions
 */
export const getAllPermissions = async (): Promise<PermissionResponse> => {
  try {
    const q = query(
      collection(db, 'permissions'),
      orderBy('category', 'asc'),
      orderBy('name', 'asc')
    )
    const querySnapshot = await getDocs(q)
    const permissions: PermissionData[] = []

    querySnapshot.forEach((doc) => {
      permissions.push({
        id: doc.id,
        ...(doc.data() as Omit<PermissionData, 'id'>),
      })
    })

    return {
      success: true,
      message: `Retrieved ${permissions.length} permissions`,
      data: permissions,
    }
  } catch (error) {
    console.error('Error getting permissions:', error)
    return {
      success: false,
      message: 'Failed to retrieve permissions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get permission by ID
 */
export const getPermissionById = async (
  permissionId: string
): Promise<PermissionResponse> => {
  try {
    const docRef = doc(db, 'permissions', permissionId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Permission not found',
        error: 'Permission does not exist',
      }
    }

    return {
      success: true,
      message: 'Permission retrieved successfully',
      data: {
        id: docSnap.id,
        ...(docSnap.data() as Omit<PermissionData, 'id'>),
      },
    }
  } catch (error) {
    console.error('Error getting permission:', error)
    return {
      success: false,
      message: 'Failed to retrieve permission',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get permissions by role
 */
export const getPermissionsByRole = async (
  roleId: string
): Promise<PermissionResponse> => {
  try {
    const q = query(
      collection(db, 'permissions'),
      where('assignedRoles', 'array-contains', roleId),
      orderBy('category', 'asc')
    )
    const querySnapshot = await getDocs(q)
    const permissions: PermissionData[] = []

    querySnapshot.forEach((doc) => {
      permissions.push({
        id: doc.id,
        ...(doc.data() as Omit<PermissionData, 'id'>),
      })
    })

    return {
      success: true,
      message: `Retrieved ${permissions.length} permissions for role`,
      data: permissions,
    }
  } catch (error) {
    console.error('Error getting permissions by role:', error)
    return {
      success: false,
      message: 'Failed to retrieve permissions for role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get permissions by category
 */
export const getPermissionsByCategory = async (
  category: string
): Promise<PermissionResponse> => {
  try {
    const q = query(
      collection(db, 'permissions'),
      where('category', '==', category),
      where('isActive', '==', true),
      orderBy('name', 'asc')
    )
    const querySnapshot = await getDocs(q)
    const permissions: PermissionData[] = []

    querySnapshot.forEach((doc) => {
      permissions.push({
        id: doc.id,
        ...(doc.data() as Omit<PermissionData, 'id'>),
      })
    })

    return {
      success: true,
      message: `Retrieved ${permissions.length} permissions in category`,
      data: permissions,
    }
  } catch (error) {
    console.error('Error getting permissions by category:', error)
    return {
      success: false,
      message: 'Failed to retrieve permissions by category',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create permission
 */
export const createPermission = async (
  permissionData: Omit<PermissionData, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>,
  createdBy: string = 'system'
): Promise<PermissionResponse> => {
  try {
    // Validate permission name
    const validateResult = await validatePermissionName(permissionData.name)
    if (!validateResult.success) {
      return validateResult
    }

    // Validate code uniqueness
    const codeResult = await validatePermissionCode(permissionData.code)
    if (!codeResult.success) {
      return codeResult
    }

    const newPermission: PermissionData = {
      ...permissionData,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy,
      updatedBy: createdBy,
    }

    const docRef = await addDoc(collection(db, 'permissions'), newPermission)

    return {
      success: true,
      message: 'Permission created successfully',
      data: {
        ...newPermission,
        id: docRef.id,
      },
    }
  } catch (error) {
    console.error('Error creating permission:', error)
    return {
      success: false,
      message: 'Failed to create permission',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update permission
 */
export const updatePermission = async (
  permissionId: string,
  updates: Partial<PermissionData>,
  updatedBy: string = 'system'
): Promise<PermissionResponse> => {
  try {
    const docRef = doc(db, 'permissions', permissionId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Permission not found',
        error: 'Permission does not exist',
      }
    }

    // If updating name, validate uniqueness
    if (updates.name) {
      const existingPerm = docSnap.data() as PermissionData
      if (updates.name !== existingPerm.name) {
        const validateResult = await validatePermissionName(updates.name)
        if (!validateResult.success) {
          return validateResult
        }
      }
    }

    const updateData = {
      ...updates,
      updatedAt: Timestamp.now(),
      updatedBy,
    }

    await updateDoc(docRef, updateData as any)

    return {
      success: true,
      message: 'Permission updated successfully',
      data: {
        id: permissionId,
        ...(docSnap.data() as Omit<PermissionData, 'id'>),
        ...updateData,
      },
    }
  } catch (error) {
    console.error('Error updating permission:', error)
    return {
      success: false,
      message: 'Failed to update permission',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Delete permission
 */
export const deletePermission = async (
  permissionId: string
): Promise<PermissionResponse> => {
  try {
    const docRef = doc(db, 'permissions', permissionId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Permission not found',
        error: 'Permission does not exist',
      }
    }

    const permission = docSnap.data() as PermissionData

    // Protect system permissions
    if (permission.code.startsWith('system.')) {
      return {
        success: false,
        message: 'Cannot delete system permissions',
        error: 'System permissions are protected',
      }
    }

    // Check if permission is assigned to roles
    if (permission.assignedRoles && permission.assignedRoles.length > 0) {
      return {
        success: false,
        message: 'Cannot delete permission assigned to roles',
        error: `Permission assigned to ${permission.assignedRoles.length} role(s)`,
      }
    }

    await deleteDoc(docRef)

    return {
      success: true,
      message: 'Permission deleted successfully',
    }
  } catch (error) {
    console.error('Error deleting permission:', error)
    return {
      success: false,
      message: 'Failed to delete permission',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Assign permissions to roles
 */
export const assignPermissionsToRoles = async (
  permissionId: string,
  roleIds: string[]
): Promise<PermissionResponse> => {
  try {
    const docRef = doc(db, 'permissions', permissionId)
    const docSnap = await getDoc(docRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Permission not found',
        error: 'Permission does not exist',
      }
    }

    const updateData: any = {
      assignedRoles: roleIds,
      updatedAt: Timestamp.now(),
      updatedBy: 'system',
    }

    await updateDoc(docRef, updateData)

    return {
      success: true,
      message: `Permission assigned to ${roleIds.length} role(s)`,
      data: {
        id: permissionId,
        ...(docSnap.data() as Omit<PermissionData, 'id'>),
        assignedRoles: roleIds,
      },
    }
  } catch (error) {
    console.error('Error assigning permissions to roles:', error)
    return {
      success: false,
      message: 'Failed to assign permissions to roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get permissions for user (direct + via roles)
 */
export const getPermissionsForUser = async (userId: string): Promise<PermissionResponse> => {
  try {
    // Get user's roles
    const userRef = doc(db, 'users', userId)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) {
      return {
        success: false,
        message: 'User not found',
        error: 'User does not exist',
      }
    }

    const userData = userSnap.data()
    const userRole = userData?.role || []

    // Get permissions for user's role
    const rolePermissions: PermissionData[] = []
    if (userRole) {
      const q = query(
        collection(db, 'permissions'),
        where('assignedRoles', 'array-contains', userRole),
        where('isActive', '==', true)
      )
      const querySnapshot = await getDocs(q)
      querySnapshot.forEach((doc) => {
        rolePermissions.push({
          id: doc.id,
          ...(doc.data() as Omit<PermissionData, 'id'>),
        })
      })
    }

    // Get direct user permissions
    const q = query(
      collection(db, 'permissions'),
      where('assignedUsers', 'array-contains', userId),
      where('isActive', '==', true)
    )
    const querySnapshot = await getDocs(q)
    const directPermissions: PermissionData[] = []
    querySnapshot.forEach((doc) => {
      directPermissions.push({
        id: doc.id,
        ...(doc.data() as Omit<PermissionData, 'id'>),
      })
    })

    // Merge and deduplicate
    const allPermissions = [...rolePermissions, ...directPermissions]
    const uniquePermissions = Array.from(
      new Map(allPermissions.map((p) => [p.id, p])).values()
    )

    return {
      success: true,
      message: `Retrieved ${uniquePermissions.length} permissions for user`,
      data: uniquePermissions,
    }
  } catch (error) {
    console.error('Error getting permissions for user:', error)
    return {
      success: false,
      message: 'Failed to get permissions for user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get permission statistics
 */
export const getPermissionStats = async (): Promise<PermissionResponse> => {
  try {
    const q = query(collection(db, 'permissions'), orderBy('category', 'asc'))
    const querySnapshot = await getDocs(q)

    let totalPermissions = 0
    let activePermissions = 0
    const byCategory: Record<string, number> = {}
    const byRiskLevel: Record<string, number> = {}
    const usersWithDirectPermissions = new Set<string>()

    querySnapshot.forEach((doc) => {
      const permission = doc.data() as PermissionData
      totalPermissions++

      if (permission.isActive) {
        activePermissions++
      }

      // Count by category
      byCategory[permission.category] = (byCategory[permission.category] || 0) + 1

      // Count by risk level
      const riskLevel = permission.metadata?.riskLevel || 'low'
      byRiskLevel[riskLevel] = (byRiskLevel[riskLevel] || 0) + 1

      // Count users with direct permissions
      if (permission.assignedUsers) {
        permission.assignedUsers.forEach((userId) => {
          usersWithDirectPermissions.add(userId)
        })
      }
    })

    const stats: PermissionStats = {
      totalPermissions,
      activePermissions,
      inactivePermissions: totalPermissions - activePermissions,
      byCategory,
      byRiskLevel,
      rolesCount: 0, // Will be calculated separately
      usersWithDirectPermissions: usersWithDirectPermissions.size,
    }

    return {
      success: true,
      message: 'Permission statistics retrieved',
      data: stats,
    }
  } catch (error) {
    console.error('Error getting permission stats:', error)
    return {
      success: false,
      message: 'Failed to get permission statistics',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Search permissions by name or code
 */
export const searchPermissions = async (query: string): Promise<PermissionResponse> => {
  try {
    const lowerQuery = query.toLowerCase()
    const allResult = await getAllPermissions()

    if (!allResult.success || !Array.isArray(allResult.data)) {
      return allResult
    }

    const results = (allResult.data as PermissionData[]).filter(
      (permission) =>
        permission.name.toLowerCase().includes(lowerQuery) ||
        permission.code.toLowerCase().includes(lowerQuery) ||
        permission.description.toLowerCase().includes(lowerQuery)
    )

    return {
      success: true,
      message: `Found ${results.length} matching permission(s)`,
      data: results,
    }
  } catch (error) {
    console.error('Error searching permissions:', error)
    return {
      success: false,
      message: 'Failed to search permissions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Validate permission name (uniqueness)
 */
export const validatePermissionName = async (name: string): Promise<PermissionResponse> => {
  try {
    if (!name || name.trim().length === 0) {
      return {
        success: false,
        message: 'Permission name is required',
        error: 'Name cannot be empty',
      }
    }

    if (name.length < 3) {
      return {
        success: false,
        message: 'Permission name must be at least 3 characters',
        error: 'Name too short',
      }
    }

    // Check uniqueness
    const q = query(collection(db, 'permissions'), where('name', '==', name))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.size > 0) {
      return {
        success: false,
        message: 'Permission name already exists',
        error: 'Duplicate name',
      }
    }

    return {
      success: true,
      message: 'Permission name is valid',
    }
  } catch (error) {
    console.error('Error validating permission name:', error)
    return {
      success: false,
      message: 'Failed to validate permission name',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Validate permission code (uniqueness)
 */
export const validatePermissionCode = async (code: string): Promise<PermissionResponse> => {
  try {
    if (!code || code.trim().length === 0) {
      return {
        success: false,
        message: 'Permission code is required',
        error: 'Code cannot be empty',
      }
    }

    // Validate code format (should be like 'module.action')
    if (!/^[a-z_]+\.[a-z_]+$/.test(code)) {
      return {
        success: false,
        message: 'Permission code must be in format "module.action" (lowercase with underscore)',
        error: 'Invalid code format',
      }
    }

    // Check uniqueness
    const q = query(collection(db, 'permissions'), where('code', '==', code))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.size > 0) {
      return {
        success: false,
        message: 'Permission code already exists',
        error: 'Duplicate code',
      }
    }

    return {
      success: true,
      message: 'Permission code is valid',
    }
  } catch (error) {
    console.error('Error validating permission code:', error)
    return {
      success: false,
      message: 'Failed to validate permission code',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Initialize default permissions
 */
export const initializeDefaultPermissions = async (): Promise<PermissionResponse> => {
  try {
    // Check if permissions already exist
    const q = query(collection(db, 'permissions'))
    const querySnapshot = await getDocs(q)

    if (querySnapshot.size > 0) {
      return {
        success: false,
        message: 'Permissions already initialized',
        error: 'Database already contains permissions',
      }
    }

    // Add default permissions
    const batch = writeBatch(db)
    const collectionRef = collection(db, 'permissions')

    DEFAULT_PERMISSIONS.forEach((permission) => {
      const newRef = doc(collectionRef)
      batch.set(newRef, {
        ...permission,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        createdBy: 'system',
        updatedBy: 'system',
      })
    })

    await batch.commit()

    return {
      success: true,
      message: `Initialized ${DEFAULT_PERMISSIONS.length} default permissions`,
      data: DEFAULT_PERMISSIONS,
    }
  } catch (error) {
    console.error('Error initializing permissions:', error)
    return {
      success: false,
      message: 'Failed to initialize permissions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
