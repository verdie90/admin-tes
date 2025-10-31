import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  Timestamp,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'

// ============= TYPES & INTERFACES =============

export interface Role {
  id?: string
  name: string
  description: string
  status: 'active' | 'inactive'
  users?: number
  permissionIds: string[]
  createdAt?: Date
  updatedAt?: Date
  createdBy?: string
  updatedBy?: string
}

export interface RolePermission {
  roleId: string
  permissionId: string
  assignedAt?: Date
}

export interface RoleResponse {
  success: boolean
  message: string
  data?: Role | Role[]
  error?: string
}

export interface RolesResponse {
  success: boolean
  message: string
  data?: Role[]
  total?: number
  error?: string
}

// ============= DEFAULT ROLES =============

export const DEFAULT_ROLES: Role[] = [
  {
    name: 'ADMIN',
    description: 'Full system access with all permissions',
    status: 'active',
    permissionIds: ['view-all', 'create-all', 'edit-all', 'delete-all', 'manage-roles', 'manage-users'],
    users: 0,
  },
  {
    name: 'MODERATOR',
    description: 'Moderation capabilities and content management',
    status: 'active',
    permissionIds: ['view-all', 'create-content', 'edit-content', 'delete-content', 'manage-comments'],
    users: 0,
  },
  {
    name: 'USER',
    description: 'Basic user access with limited permissions',
    status: 'active',
    permissionIds: ['view-own', 'create-own', 'edit-own', 'delete-own'],
    users: 0,
  },
]

// ============= CRUD FUNCTIONS =============

/**
 * Get all roles from Firestore
 * @returns RolesResponse with array of roles
 */
export const getAllRoles = async (): Promise<RolesResponse> => {
  try {
    const rolesRef = collection(db, 'roles')
    const snapshot = await getDocs(rolesRef)

    if (snapshot.empty) {
      return {
        success: true,
        message: 'No roles found',
        data: [],
        total: 0,
      }
    }

    const roles = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
    })) as Role[]

    return {
      success: true,
      message: `Retrieved ${roles.length} roles`,
      data: roles,
      total: roles.length,
    }
  } catch (error) {
    console.error('Error getting roles:', error)
    return {
      success: false,
      message: 'Failed to retrieve roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get role by ID
 * @param roleId - Role document ID
 * @returns RoleResponse with single role
 */
export const getRoleById = async (roleId: string): Promise<RoleResponse> => {
  try {
    const roleRef = doc(db, 'roles', roleId)
    const docSnap = await getDoc(roleRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'Role not found',
        error: 'Role with the specified ID does not exist',
      }
    }

    const role = {
      id: docSnap.id,
      ...docSnap.data(),
      createdAt: docSnap.data().createdAt?.toDate(),
      updatedAt: docSnap.data().updatedAt?.toDate(),
    } as Role

    return {
      success: true,
      message: 'Role retrieved successfully',
      data: role,
    }
  } catch (error) {
    console.error('Error getting role:', error)
    return {
      success: false,
      message: 'Failed to retrieve role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get role by name
 * @param roleName - Role name to search
 * @returns RoleResponse with matching role
 */
export const getRoleByName = async (roleName: string): Promise<RoleResponse> => {
  try {
    const rolesRef = collection(db, 'roles')
    const q = query(rolesRef, where('name', '==', roleName))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: false,
        message: 'Role not found',
        error: `No role found with name: ${roleName}`,
      }
    }

    const role = {
      id: snapshot.docs[0].id,
      ...snapshot.docs[0].data(),
      createdAt: snapshot.docs[0].data().createdAt?.toDate(),
      updatedAt: snapshot.docs[0].data().updatedAt?.toDate(),
    } as Role

    return {
      success: true,
      message: 'Role retrieved successfully',
      data: role,
    }
  } catch (error) {
    console.error('Error getting role by name:', error)
    return {
      success: false,
      message: 'Failed to retrieve role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create new role
 * @param role - Role data to create
 * @param userId - User ID creating the role
 * @returns RoleResponse with created role
 */
export const createRole = async (role: Omit<Role, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>, userId?: string): Promise<RoleResponse> => {
  try {
    // Check if role name already exists
    const existingRole = await getRoleByName(role.name)
    if (existingRole.success) {
      return {
        success: false,
        message: 'Role name already exists',
        error: `A role named "${role.name}" already exists`,
      }
    }

    const rolesRef = collection(db, 'roles')
    const newRole = {
      ...role,
      permissionIds: role.permissionIds || [],
      users: 0,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy: userId || 'system',
      updatedBy: userId || 'system',
    }

    const docRef = await addDoc(rolesRef, newRole)

    return {
      success: true,
      message: 'Role created successfully',
      data: {
        id: docRef.id,
        ...newRole,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    }
  } catch (error) {
    console.error('Error creating role:', error)
    return {
      success: false,
      message: 'Failed to create role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update role
 * @param roleId - Role document ID
 * @param updates - Partial role data to update
 * @param userId - User ID performing the update
 * @returns RoleResponse with updated role
 */
export const updateRole = async (roleId: string, updates: Partial<Omit<Role, 'id' | 'createdAt' | 'updatedAt' | 'createdBy'>>, userId?: string): Promise<RoleResponse> => {
  try {
    const roleRef = doc(db, 'roles', roleId)

    // Check if role exists
    const roleSnap = await getDoc(roleRef)
    if (!roleSnap.exists()) {
      return {
        success: false,
        message: 'Role not found',
        error: 'Role with the specified ID does not exist',
      }
    }

    // Check if name is being updated and if it's already taken
    if (updates.name && updates.name !== roleSnap.data().name) {
      const existingRole = await getRoleByName(updates.name)
      if (existingRole.success) {
        return {
          success: false,
          message: 'Role name already exists',
          error: `A role named "${updates.name}" already exists`,
        }
      }
    }

    const updateData = {
      ...updates,
      updatedAt: Timestamp.now(),
      updatedBy: userId || 'system',
    }

    await updateDoc(roleRef, updateData)

    // Get updated role
    const updatedSnap = await getDoc(roleRef)
    const updatedData = updatedSnap.data()
    const updatedRole = {
      id: updatedSnap.id,
      ...updatedData,
      createdAt: updatedData?.createdAt?.toDate(),
      updatedAt: updatedData?.updatedAt?.toDate(),
    } as Role

    return {
      success: true,
      message: 'Role updated successfully',
      data: updatedRole,
    }
  } catch (error) {
    console.error('Error updating role:', error)
    return {
      success: false,
      message: 'Failed to update role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Delete role
 * @param roleId - Role document ID
 * @returns RoleResponse indicating success
 */
export const deleteRole = async (roleId: string): Promise<RoleResponse> => {
  try {
    const roleRef = doc(db, 'roles', roleId)

    // Check if role exists
    const roleSnap = await getDoc(roleRef)
    if (!roleSnap.exists()) {
      return {
        success: false,
        message: 'Role not found',
        error: 'Role with the specified ID does not exist',
      }
    }

    // Prevent deleting system roles
    const roleName = roleSnap.data().name
    if (['ADMIN', 'MODERATOR', 'USER'].includes(roleName)) {
      return {
        success: false,
        message: 'Cannot delete system roles',
        error: `The "${roleName}" role is a system role and cannot be deleted`,
      }
    }

    // Check if role has users
    if (roleSnap.data().users && roleSnap.data().users > 0) {
      return {
        success: false,
        message: 'Cannot delete role with active users',
        error: `This role has ${roleSnap.data().users} active users assigned to it`,
      }
    }

    await deleteDoc(roleRef)

    return {
      success: true,
      message: 'Role deleted successfully',
    }
  } catch (error) {
    console.error('Error deleting role:', error)
    return {
      success: false,
      message: 'Failed to delete role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get all active roles
 * @returns RolesResponse with active roles only
 */
export const getActiveRoles = async (): Promise<RolesResponse> => {
  try {
    const rolesRef = collection(db, 'roles')
    const q = query(rolesRef, where('status', '==', 'active'))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: true,
        message: 'No active roles found',
        data: [],
        total: 0,
      }
    }

    const roles = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
    })) as Role[]

    return {
      success: true,
      message: `Retrieved ${roles.length} active roles`,
      data: roles,
      total: roles.length,
    }
  } catch (error) {
    console.error('Error getting active roles:', error)
    return {
      success: false,
      message: 'Failed to retrieve active roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Assign permissions to role
 * @param roleId - Role document ID
 * @param permissionIds - Array of permission IDs
 * @param userId - User ID performing the action
 * @returns RoleResponse with updated role
 */
export const assignPermissionsToRole = async (roleId: string, permissionIds: string[], userId?: string): Promise<RoleResponse> => {
  try {
    return await updateRole(roleId, { permissionIds }, userId)
  } catch (error) {
    console.error('Error assigning permissions:', error)
    return {
      success: false,
      message: 'Failed to assign permissions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get role permissions
 * @param roleId - Role document ID
 * @returns RoleResponse with role and its permissions
 */
export const getRolePermissions = async (roleId: string): Promise<RoleResponse> => {
  try {
    const roleResponse = await getRoleById(roleId)
    if (!roleResponse.success) {
      return roleResponse
    }

    const role = roleResponse.data as Role

    return {
      success: true,
      message: 'Role permissions retrieved successfully',
      data: role,
    }
  } catch (error) {
    console.error('Error getting role permissions:', error)
    return {
      success: false,
      message: 'Failed to get role permissions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Initialize default roles if they don't exist
 * @returns RolesResponse with created roles
 */
export const initializeDefaultRoles = async (): Promise<RolesResponse> => {
  try {
    const existingRoles = await getAllRoles()
    if ((existingRoles.total || 0) > 0) {
      return {
        success: true,
        message: 'Roles already exist',
        data: existingRoles.data,
        total: existingRoles.total,
      }
    }

    const batch = writeBatch(db)
    const rolesRef = collection(db, 'roles')
    const createdRoles: Role[] = []

    for (const defaultRole of DEFAULT_ROLES) {
      const newRoleRef = doc(rolesRef)
      const roleData = {
        ...defaultRole,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
        createdBy: 'system',
        updatedBy: 'system',
      }

      batch.set(newRoleRef, roleData)
      createdRoles.push({
        id: newRoleRef.id,
        ...roleData,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    }

    await batch.commit()

    return {
      success: true,
      message: `Initialized ${createdRoles.length} default roles`,
      data: createdRoles,
      total: createdRoles.length,
    }
  } catch (error) {
    console.error('Error initializing default roles:', error)
    return {
      success: false,
      message: 'Failed to initialize default roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update role user count
 * @param roleId - Role document ID
 * @param count - New user count
 * @returns RoleResponse
 */
export const updateRoleUserCount = async (roleId: string, count: number): Promise<RoleResponse> => {
  try {
    const roleRef = doc(db, 'roles', roleId)

    const roleSnap = await getDoc(roleRef)
    if (!roleSnap.exists()) {
      return {
        success: false,
        message: 'Role not found',
        error: 'Role with the specified ID does not exist',
      }
    }

    await updateDoc(roleRef, {
      users: count,
      updatedAt: Timestamp.now(),
    })

    const updatedSnap = await getDoc(roleRef)
    const updatedData = updatedSnap.data()
    const updatedRole = {
      id: updatedSnap.id,
      ...updatedData,
      createdAt: updatedData?.createdAt?.toDate(),
      updatedAt: updatedData?.updatedAt?.toDate(),
    } as Role

    return {
      success: true,
      message: 'Role user count updated successfully',
      data: updatedRole,
    }
  } catch (error) {
    console.error('Error updating role user count:', error)
    return {
      success: false,
      message: 'Failed to update role user count',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Search roles by name or description
 * @param searchTerm - Search term
 * @returns RolesResponse with matching roles
 */
export const searchRoles = async (searchTerm: string): Promise<RolesResponse> => {
  try {
    const allRolesResponse = await getAllRoles()
    if (!allRolesResponse.success || !allRolesResponse.data) {
      return allRolesResponse
    }

    const term = searchTerm.toLowerCase()
    const filteredRoles = allRolesResponse.data.filter(
      (role) =>
        role.name.toLowerCase().includes(term) ||
        role.description.toLowerCase().includes(term)
    )

    return {
      success: true,
      message: `Found ${filteredRoles.length} matching roles`,
      data: filteredRoles,
      total: filteredRoles.length,
    }
  } catch (error) {
    console.error('Error searching roles:', error)
    return {
      success: false,
      message: 'Failed to search roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get role statistics
 * @returns RoleResponse with statistics
 */
export const getRoleStatistics = async (): Promise<any> => {
  try {
    const allRolesResponse = await getAllRoles()
    if (!allRolesResponse.success || !allRolesResponse.data) {
      return {
        success: false,
        message: 'Failed to get statistics',
        error: 'Could not retrieve roles',
      }
    }

    const roles = allRolesResponse.data
    const totalRoles = roles.length
    const activeRoles = roles.filter((r) => r.status === 'active').length
    const totalUsers = roles.reduce((sum, r) => sum + (r.users || 0), 0)
    const systemRoles = roles.filter((r) => ['ADMIN', 'MODERATOR', 'USER'].includes(r.name)).length
    const customRoles = totalRoles - systemRoles

    return {
      success: true,
      message: 'Role statistics retrieved successfully',
      data: {
        totalRoles,
        activeRoles,
        inactiveRoles: totalRoles - activeRoles,
        totalUsers,
        systemRoles,
        customRoles,
        avgUsersPerRole: totalRoles > 0 ? Math.round(totalUsers / totalRoles) : 0,
      },
    }
  } catch (error) {
    console.error('Error getting role statistics:', error)
    return {
      success: false,
      message: 'Failed to get role statistics',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Bulk update roles status
 * @param roleIds - Array of role IDs
 * @param status - New status
 * @returns RolesResponse
 */
export const bulkUpdateRolesStatus = async (roleIds: string[], status: 'active' | 'inactive'): Promise<RolesResponse> => {
  try {
    const batch = writeBatch(db)
    const updatedRoles: Role[] = []

    for (const roleId of roleIds) {
      const roleRef = doc(db, 'roles', roleId)
      const roleSnap = await getDoc(roleRef)

      if (roleSnap.exists()) {
        // Don't allow disabling system roles
        const roleName = roleSnap.data().name
        if (['ADMIN', 'MODERATOR', 'USER'].includes(roleName) && status === 'inactive') {
          continue
        }

        batch.update(roleRef, {
          status,
          updatedAt: Timestamp.now(),
        })

        updatedRoles.push({
          id: roleSnap.id,
          ...roleSnap.data(),
          status,
          updatedAt: new Date(),
        } as Role)
      }
    }

    await batch.commit()

    return {
      success: true,
      message: `Updated ${updatedRoles.length} roles`,
      data: updatedRoles,
      total: updatedRoles.length,
    }
  } catch (error) {
    console.error('Error bulk updating roles:', error)
    return {
      success: false,
      message: 'Failed to bulk update roles',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get roles with user count (enhanced)
 * @returns RolesResponse with detailed info
 */
export const getRolesWithUserCount = async (): Promise<RolesResponse> => {
  try {
    const allRolesResponse = await getAllRoles()
    if (!allRolesResponse.success || !allRolesResponse.data) {
      return allRolesResponse
    }

    const roles = allRolesResponse.data.map((role) => ({
      ...role,
      userCount: role.users || 0,
      permissions: role.permissionIds?.length || 0,
      isSystem: ['ADMIN', 'MODERATOR', 'USER'].includes(role.name),
    }))

    return {
      success: true,
      message: 'Roles with user counts retrieved successfully',
      data: roles,
      total: roles.length,
    }
  } catch (error) {
    console.error('Error getting roles with user count:', error)
    return {
      success: false,
      message: 'Failed to get roles with user count',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Validate role data
 * @param role - Role data to validate
 * @returns Validation result
 */
export const validateRoleData = (role: Partial<Role>): { isValid: boolean; errors: string[] } => {
  const errors: string[] = []

  if (!role.name || role.name.trim().length === 0) {
    errors.push('Role name is required')
  } else if (role.name.length < 3) {
    errors.push('Role name must be at least 3 characters')
  } else if (role.name.length > 50) {
    errors.push('Role name must not exceed 50 characters')
  }

  if (!role.description || role.description.trim().length === 0) {
    errors.push('Role description is required')
  } else if (role.description.length < 10) {
    errors.push('Role description must be at least 10 characters')
  } else if (role.description.length > 500) {
    errors.push('Role description must not exceed 500 characters')
  }

  if (!role.status || !['active', 'inactive'].includes(role.status)) {
    errors.push('Invalid role status')
  }

  if (!Array.isArray(role.permissionIds)) {
    errors.push('permissionIds must be an array')
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}
