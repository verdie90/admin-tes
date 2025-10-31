import { NextRequest, NextResponse } from 'next/server'
import {
  getPasswordPolicy,
  updatePasswordPolicy,
  validatePassword,
  createPasswordResetToken,
  verifyPasswordResetToken,
  completePasswordReset,
  getUserPasswordStatus,
  forcePasswordChange,
  recordFailedLoginAttempt,
  recordSuccessfulLogin,
  unlockUserAccount,
  getExpiredPasswords,
  getUsersNeedingPasswordChange,
  getLockedUserAccounts,
  PasswordPolicy,
} from '@/lib/firestore/passwordService'

/**
 * GET handler for password endpoints
 * Query params:
 * - action: 'policy' | 'status' | 'expired' | 'needs-change' | 'locked'
 * - userId: string (for status)
 * - token: string (for verify-token)
 * - limit: number (for lists)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const action = searchParams.get('action') || 'policy'
    const userId = searchParams.get('userId') || ''
    const token = searchParams.get('token') || ''
    const limit = parseInt(searchParams.get('limit') || '50')

    let result: any

    switch (action) {
      case 'policy':
        result = await getPasswordPolicy()
        break

      case 'status':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        result = await getUserPasswordStatus(userId)
        break

      case 'verify-token':
        if (!token) {
          return NextResponse.json({ success: false, error: 'token required' }, { status: 400 })
        }
        result = await verifyPasswordResetToken(token)
        if (!result) {
          return NextResponse.json({
            success: false,
            error: 'Invalid or expired token',
          })
        }
        break

      case 'expired':
        result = await getExpiredPasswords(limit)
        break

      case 'needs-change':
        result = await getUsersNeedingPasswordChange(limit)
        break

      case 'locked':
        result = await getLockedUserAccounts(limit)
        break

      default:
        return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Password API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process password request',
      },
      { status: 500 }
    )
  }
}

/**
 * POST handler for password management
 * Body actions:
 * - 'validate': Validate password strength
 * - 'update-policy': Update password policy
 * - 'reset-token': Create password reset token
 * - 'complete-reset': Complete password reset
 * - 'force-change': Force password change
 * - 'failed-login': Record failed login attempt
 * - 'success-login': Record successful login
 * - 'unlock': Unlock user account
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, password, policy, userId, token, newPasswordHash, reason } = body

    let result: any

    switch (action) {
      case 'validate':
        if (!password) {
          return NextResponse.json({ success: false, error: 'password required' }, { status: 400 })
        }
        result = await validatePassword(password)
        break

      case 'update-policy':
        if (!policy) {
          return NextResponse.json({ success: false, error: 'policy required' }, { status: 400 })
        }
        await updatePasswordPolicy(policy as PasswordPolicy)
        result = { message: 'Password policy updated' }
        break

      case 'reset-token':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        result = await createPasswordResetToken(userId, body.userEmail || '')
        break

      case 'complete-reset':
        if (!token || !newPasswordHash) {
          return NextResponse.json({ success: false, error: 'token and newPasswordHash required' }, { status: 400 })
        }
        // Get reset record to find ID
        const resetRecord = await verifyPasswordResetToken(token)
        if (!resetRecord) {
          return NextResponse.json({ success: false, error: 'Invalid or expired token' }, { status: 400 })
        }
        await completePasswordReset(resetRecord.id!, newPasswordHash)
        result = { message: 'Password reset completed' }
        break

      case 'force-change':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        await forcePasswordChange(userId, reason || 'Admin requested password change')
        result = { message: 'Password change forced' }
        break

      case 'failed-login':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        await recordFailedLoginAttempt(userId)
        result = { message: 'Failed login recorded' }
        break

      case 'success-login':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        await recordSuccessfulLogin(userId)
        result = { message: 'Successful login recorded' }
        break

      case 'unlock':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        await unlockUserAccount(userId)
        result = { message: 'User account unlocked' }
        break

      default:
        return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Password API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process password request',
      },
      { status: 500 }
    )
  }
}
