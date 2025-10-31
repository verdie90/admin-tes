import { NextRequest, NextResponse } from 'next/server'
import {
  createUser,
  updateUser,
  deleteUser,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
} from '@/lib/firestore/userService'
import { hashPassword } from '@/lib/auth/passwordUtils'

// ============= POST Handler =============

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, userData, userId, newStatus, newRole, password } = body

    // ===== CREATE USER =====
    if (action === 'create') {
      if (!userData || !userData.email || !userData.name || !userData.role) {
        return NextResponse.json(
          {
            success: false,
            error: 'Missing required fields: email, name, role',
          },
          { status: 400 }
        )
      }

      if (!password) {
        return NextResponse.json(
          {
            success: false,
            error: 'Password is required for new users',
          },
          { status: 400 }
        )
      }

      try {
        // Hash password
        const hashedPassword = await hashPassword(password)

        const createResponse = await createUser(
          {
            ...userData,
            email: userData.email.toLowerCase(),
          }
        )

        if (!createResponse.success) {
          return NextResponse.json(createResponse, { status: 400 })
        }

        // Store hashed password in a separate collection for security
        // This keeps passwords separate from user data
        if (createResponse.data && !Array.isArray(createResponse.data)) {
          const passwordRef = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/passwords`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: createResponse.data.id,
              hash: hashedPassword,
            }),
          })
        }

        return NextResponse.json(
          {
            success: true,
            message: 'User created successfully',
            data: createResponse.data,
          },
          { status: 201 }
        )
      } catch (error) {
        console.error('Error in create action:', error)
        return NextResponse.json(
          {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to create user',
          },
          { status: 500 }
        )
      }
    }

    // ===== UPDATE USER =====
    if (action === 'update') {
      if (!userId) {
        return NextResponse.json(
          {
            success: false,
            error: 'userId is required for update action',
          },
          { status: 400 }
        )
      }

      const updateResponse = await updateUser(userId, userData)

      if (!updateResponse.success) {
        return NextResponse.json(updateResponse, { status: 400 })
      }

      return NextResponse.json(
        {
          success: true,
          message: 'User updated successfully',
          data: updateResponse.data,
        },
        { status: 200 }
      )
    }

    // ===== UPDATE PASSWORD =====
    if (action === 'updatePassword') {
      if (!userId) {
        return NextResponse.json(
          {
            success: false,
            error: 'userId is required for updatePassword action',
          },
          { status: 400 }
        )
      }

      if (!password) {
        return NextResponse.json(
          {
            success: false,
            error: 'New password is required',
          },
          { status: 400 }
        )
      }

      try {
        // Hash new password
        const hashedPassword = await hashPassword(password)

        // Store/update hashed password
        const passwordResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/passwords`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            hash: hashedPassword,
            action: 'update',
          }),
        })

        const passwordData = await passwordResponse.json()

        if (!passwordData.success) {
          return NextResponse.json(passwordData, { status: 400 })
        }

        // Update user's password reset info
        const userUpdateResponse = await updateUser(userId, {
          updatedAt: new Date(),
        })

        return NextResponse.json(
          {
            success: true,
            message: 'Password reset successfully',
            data: userUpdateResponse.data,
          },
          { status: 200 }
        )
      } catch (error) {
        console.error('Error updating password:', error)
        return NextResponse.json(
          {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to update password',
          },
          { status: 500 }
        )
      }
    }

    // ===== UPDATE STATUS =====
    if (action === 'updateStatus') {
      if (!userId || !newStatus) {
        return NextResponse.json(
          {
            success: false,
            error: 'userId and newStatus are required',
          },
          { status: 400 }
        )
      }

      const statusResponse = await updateUserStatus(userId, newStatus)

      if (!statusResponse.success) {
        return NextResponse.json(statusResponse, { status: 400 })
      }

      return NextResponse.json(
        {
          success: true,
          message: `User status updated to ${newStatus}`,
          data: statusResponse.data,
        },
        { status: 200 }
      )
    }

    // ===== UPDATE ROLE =====
    if (action === 'updateRole') {
      if (!userId || !newRole) {
        return NextResponse.json(
          {
            success: false,
            error: 'userId and newRole are required',
          },
          { status: 400 }
        )
      }

      const roleResponse = await updateUserRole(userId, newRole)

      if (!roleResponse.success) {
        return NextResponse.json(roleResponse, { status: 400 })
      }

      return NextResponse.json(
        {
          success: true,
          message: `User role updated to ${newRole}`,
          data: roleResponse.data,
        },
        { status: 200 }
      )
    }

    // ===== DELETE USER =====
    if (action === 'delete') {
      if (!userId) {
        return NextResponse.json(
          {
            success: false,
            error: 'userId is required for delete action',
          },
          { status: 400 }
        )
      }

      try {
        const deleteResponse = await deleteUser(userId)

        if (!deleteResponse.success) {
          return NextResponse.json(deleteResponse, { status: 400 })
        }

        // Also delete password record
        await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/passwords`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            action: 'delete',
          }),
        })

        return NextResponse.json(
          {
            success: true,
            message: 'User deleted successfully',
          },
          { status: 200 }
        )
      } catch (error) {
        console.error('Error deleting user:', error)
        return NextResponse.json(
          {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to delete user',
          },
          { status: 500 }
        )
      }
    }

    // Invalid action
    return NextResponse.json(
      {
        success: false,
        error: `Invalid action: ${action}. Valid actions: create, update, updatePassword, updateStatus, updateRole, delete`,
      },
      { status: 400 }
    )
  } catch (error) {
    console.error('API Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}

// ============= GET Handler =============

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')

    // Get all users or specific user
    const usersResponse = await getAllUsers()

    if (!usersResponse.success) {
      return NextResponse.json(usersResponse, { status: 400 })
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Users retrieved successfully',
        data: usersResponse.data,
        stats: usersResponse.stats,
        total: usersResponse.total,
      },
      { status: 200 }
    )
  } catch (error) {
    console.error('API Error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}
