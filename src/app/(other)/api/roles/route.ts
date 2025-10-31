import { NextRequest, NextResponse } from 'next/server'
import {
  getAllRoles,
  getRoleById,
  getRoleByName,
  createRole,
  updateRole,
  deleteRole,
  getRolePermissions,
  assignPermissionsToRole,
  getActiveRoles,
  initializeDefaultRoles,
  searchRoles,
  getRoleStatistics,
  bulkUpdateRolesStatus,
  getRolesWithUserCount,
  validateRoleData,
} from '@/lib/firestore/roleService'

/**
 * GET /api/roles
 * Retrieve roles with optional filters
 * Query params: id, name, action, search
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const action = searchParams.get('action')
    const id = searchParams.get('id')
    const name = searchParams.get('name')
    const search = searchParams.get('search')

    // Get specific role by ID
    if (id) {
      const response = await getRoleById(id)
      return NextResponse.json(response)
    }

    // Get role by name
    if (name) {
      const response = await getRoleByName(name)
      return NextResponse.json(response)
    }

    // Search roles
    if (search) {
      const response = await searchRoles(search)
      return NextResponse.json(response)
    }

    // Get role statistics
    if (action === 'statistics') {
      const response = await getRoleStatistics()
      return NextResponse.json(response)
    }

    // Get active roles only
    if (action === 'active') {
      const response = await getActiveRoles()
      return NextResponse.json(response)
    }

    // Get roles with user count
    if (action === 'with-users') {
      const response = await getRolesWithUserCount()
      return NextResponse.json(response)
    }

    // Get all roles
    const response = await getAllRoles()
    return NextResponse.json(response)
  } catch (error) {
    console.error('Error in GET /api/roles:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

/**
 * POST /api/roles
 * Create, update, delete, or manage roles
 * Body: { action, roleData, roleId, permissionIds, userId, roleIds, status }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, roleData, roleId, permissionIds, userId, roleIds, status } = body

    switch (action) {
      // Create new role
      case 'create': {
        if (!roleData || !roleData.name || !roleData.description) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid role data',
              error: 'name and description are required',
            },
            { status: 400 }
          )
        }

        // Validate role data
        const validation = validateRoleData(roleData)
        if (!validation.isValid) {
          return NextResponse.json(
            {
              success: false,
              message: 'Validation failed',
              error: validation.errors.join(', '),
            },
            { status: 400 }
          )
        }

        const response = await createRole(roleData, userId)
        return NextResponse.json(response)
      }

      // Update existing role
      case 'update': {
        if (!roleId || !roleData) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid request',
              error: 'roleId and roleData are required',
            },
            { status: 400 }
          )
        }

        // Validate role data (partial validation for updates)
        const validation = validateRoleData(roleData)
        if (!validation.isValid) {
          return NextResponse.json(
            {
              success: false,
              message: 'Validation failed',
              error: validation.errors.join(', '),
            },
            { status: 400 }
          )
        }

        const response = await updateRole(roleId, roleData, userId)
        return NextResponse.json(response)
      }

      // Delete role
      case 'delete': {
        if (!roleId) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid request',
              error: 'roleId is required',
            },
            { status: 400 }
          )
        }

        const response = await deleteRole(roleId)
        return NextResponse.json(response)
      }

      // Assign permissions to role
      case 'assignPermissions': {
        if (!roleId || !Array.isArray(permissionIds)) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid request',
              error: 'roleId and permissionIds array are required',
            },
            { status: 400 }
          )
        }

        const response = await assignPermissionsToRole(roleId, permissionIds, userId)
        return NextResponse.json(response)
      }

      // Get role permissions
      case 'getPermissions': {
        if (!roleId) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid request',
              error: 'roleId is required',
            },
            { status: 400 }
          )
        }

        const response = await getRolePermissions(roleId)
        return NextResponse.json(response)
      }

      // Bulk update status
      case 'bulkUpdateStatus': {
        if (!Array.isArray(roleIds) || !status || !['active', 'inactive'].includes(status)) {
          return NextResponse.json(
            {
              success: false,
              message: 'Invalid request',
              error: 'roleIds array and valid status are required',
            },
            { status: 400 }
          )
        }

        const response = await bulkUpdateRolesStatus(roleIds, status)
        return NextResponse.json(response)
      }

      // Initialize default roles
      case 'initialize': {
        const response = await initializeDefaultRoles()
        return NextResponse.json(response)
      }

      default:
        return NextResponse.json(
          {
            success: false,
            message: 'Invalid action',
            error: `Unknown action: ${action}`,
          },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('Error in POST /api/roles:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'Internal server error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
