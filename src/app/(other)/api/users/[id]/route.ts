import { NextRequest, NextResponse } from 'next/server';
import { getUserById, updateUser } from '@/lib/auth/authService';
import { Permission } from '@/lib/rbac/permissions';
import { UpdateUserRequest } from '@/lib/auth/types';

// Middleware to check permissions
async function checkPermission(
  request: NextRequest,
  requiredPermission: Permission
): Promise<{ user: any; hasPermission: boolean }> {
  // In a real application, you would verify the token and extract user information
  // For now, this is a placeholder
  const authHeader = request.headers.get('Authorization');
  if (!authHeader) {
    return { user: null, hasPermission: false };
  }

  // Parse the token and verify permissions
  // This is a simplified version
  return { user: null, hasPermission: true };
}

// GET single user by ID
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { hasPermission } = await checkPermission(request, 'read_user' as any);

    if (!hasPermission) {
      return NextResponse.json(
        { success: false, message: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    const user = await getUserById(id);

    if (!user) {
      return NextResponse.json(
        { success: false, message: 'User not found' },
        { status: 404 }
      );
    }

    const { password, ...userWithoutPassword } = user;

    return NextResponse.json({
      success: true,
      data: userWithoutPassword,
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    return NextResponse.json(
      { success: false, message: 'An error occurred' },
      { status: 500 }
    );
  }
}

// PUT (update) user
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { hasPermission } = await checkPermission(request, 'update_user' as any);

    if (!hasPermission) {
      return NextResponse.json(
        { success: false, message: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const updateRequest = body as UpdateUserRequest;

    const response = await updateUser(id, updateRequest);

    if (!response.success) {
      return NextResponse.json(response, { status: 400 });
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json(
      { success: false, message: 'An error occurred' },
      { status: 500 }
    );
  }
}
