/**
 * Permission API Routes
 * Handles all permission-related operations
 * GET: Retrieve permissions (all, byId, byRole, byCategory, stats)
 * POST: Manage permissions (create, update, delete, assign, validate, initialize)
 */

import { NextRequest, NextResponse } from 'next/server'
import {
  getAllPermissions,
  getPermissionById,
  getPermissionsByRole,
  getPermissionsByCategory,
  createPermission,
  updatePermission,
  deletePermission,
  assignPermissionsToRoles,
  getPermissionsForUser,
  getPermissionStats,
  searchPermissions,
  validatePermissionName,
  validatePermissionCode,
  initializeDefaultPermissions,
  PermissionData,
} from '@/lib/firestore/permissionService'

/**
 * GET Handler
 * Query parameters:
 * - id: Get single permission by ID
 * - role: Get permissions by role ID
 * - category: Get permissions by category
 * - user: Get permissions for user
 * - stats: Get permission statistics
 * - search: Search permissions by query
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const id = searchParams.get('id')
    const role = searchParams.get('role')
    const category = searchParams.get('category')
    const user = searchParams.get('user')
    const stats = searchParams.get('stats')
    const search = searchParams.get('search')

    // Get single permission
    if (id) {
      const result = await getPermissionById(id)
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Get permissions by role
    if (role) {
      const result = await getPermissionsByRole(role)
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Get permissions by category
    if (category) {
      const result = await getPermissionsByCategory(category)
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Get permissions for user
    if (user) {
      const result = await getPermissionsForUser(user)
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Get statistics
    if (stats === 'true') {
      const result = await getPermissionStats()
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Search permissions
    if (search) {
      const result = await searchPermissions(search)
      return NextResponse.json(result, {
        status: result.success ? 200 : 400,
      })
    }

    // Get all permissions
    const result = await getAllPermissions()
    return NextResponse.json(result, {
      status: result.success ? 200 : 400,
    })
  } catch (error) {
    console.error('Error in permissions GET handler:', error)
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
 * POST Handler
 * Actions:
 * - create: Create new permission
 * - update: Update existing permission
 * - delete: Delete permission
 * - assign: Assign permission to roles
 * - validateName: Validate permission name
 * - validateCode: Validate permission code
 * - initialize: Initialize default permissions
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, ...data } = body

    if (!action) {
      return NextResponse.json(
        {
          success: false,
          message: 'Action is required',
          error: 'Missing action field',
        },
        { status: 400 }
      )
    }

    switch (action) {
      // Create permission
      case 'create': {
        const { permissionData, createdBy } = data
        if (!permissionData) {
          return NextResponse.json(
            {
              success: false,
              message: 'Permission data is required',
              error: 'Missing permissionData',
            },
            { status: 400 }
          )
        }
        const result = await createPermission(permissionData, createdBy || 'system')
        return NextResponse.json(result, {
          status: result.success ? 201 : 400,
        })
      }

      // Update permission
      case 'update': {
        const { id, permissionData, updatedBy } = data
        if (!id || !permissionData) {
          return NextResponse.json(
            {
              success: false,
              message: 'ID and permission data are required',
              error: 'Missing required fields',
            },
            { status: 400 }
          )
        }
        const result = await updatePermission(id, permissionData, updatedBy || 'system')
        return NextResponse.json(result, {
          status: result.success ? 200 : 400,
        })
      }

      // Delete permission
      case 'delete': {
        const { id } = data
        if (!id) {
          return NextResponse.json(
            {
              success: false,
              message: 'Permission ID is required',
              error: 'Missing id',
            },
            { status: 400 }
          )
        }
        const result = await deletePermission(id)
        return NextResponse.json(result, {
          status: result.success ? 200 : 400,
        })
      }

      // Assign permissions to roles
      case 'assign': {
        const { id, roleIds } = data
        if (!id || !Array.isArray(roleIds)) {
          return NextResponse.json(
            {
              success: false,
              message: 'Permission ID and role IDs array are required',
              error: 'Invalid parameters',
            },
            { status: 400 }
          )
        }
        const result = await assignPermissionsToRoles(id, roleIds)
        return NextResponse.json(result, {
          status: result.success ? 200 : 400,
        })
      }

      // Validate permission name
      case 'validateName': {
        const { name } = data
        if (!name) {
          return NextResponse.json(
            {
              success: false,
              message: 'Permission name is required',
              error: 'Missing name',
            },
            { status: 400 }
          )
        }
        const result = await validatePermissionName(name)
        return NextResponse.json(result, {
          status: result.success ? 200 : 400,
        })
      }

      // Validate permission code
      case 'validateCode': {
        const { code } = data
        if (!code) {
          return NextResponse.json(
            {
              success: false,
              message: 'Permission code is required',
              error: 'Missing code',
            },
            { status: 400 }
          )
        }
        const result = await validatePermissionCode(code)
        return NextResponse.json(result, {
          status: result.success ? 200 : 400,
        })
      }

      // Initialize default permissions
      case 'initialize': {
        const result = await initializeDefaultPermissions()
        return NextResponse.json(result, {
          status: result.success ? 201 : 400,
        })
      }

      default:
        return NextResponse.json(
          {
            success: false,
            message: 'Unknown action',
            error: `Action "${action}" is not supported`,
          },
          { status: 400 }
        )
    }
  } catch (error) {
    console.error('Error in permissions POST handler:', error)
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
