import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit as fbLimit,
  Timestamp,
  doc,
  updateDoc,
  getDoc,
  deleteDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'
import { logActivity } from './activityService'

// ============= TYPES =============

export interface PasswordPolicy {
  id?: string
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumbers: boolean
  requireSpecialChars: boolean
  specialChars: string
  expiryDays: number
  historyLimit: number
  lockoutAttempts: number
  lockoutDuration: number // minutes
  createdAt?: Date
  updatedAt?: Date
}

export interface PasswordHistory {
  id?: string
  userId: string
  hashedPassword: string
  createdAt: Date
  timestamp: number
}

export interface PasswordReset {
  id?: string
  userId: string
  userEmail: string
  token: string
  expiresAt: Date
  used: boolean
  createdAt: Date
  completedAt?: Date
}

export interface UserPasswordStatus {
  userId: string
  lastChanged: Date | null
  expiresAt: Date | null
  daysUntilExpiry: number
  isExpired: boolean
  needsReset: boolean
  lockoutUntil: Date | null
  isLocked: boolean
  failedAttempts: number
  historyCount: number
}

export interface PasswordStrengthResult {
  score: number // 0-5
  strength: 'very-weak' | 'weak' | 'fair' | 'good' | 'strong'
  feedback: string[]
  issues: string[]
}

// ============= DEFAULT POLICY =============

export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  minLength: 8,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?',
  expiryDays: 90,
  historyLimit: 5,
  lockoutAttempts: 5,
  lockoutDuration: 15,
}

// ============= SERVICE FUNCTIONS =============

/**
 * Get current password policy
 */
export const getPasswordPolicy = async (): Promise<PasswordPolicy> => {
  try {
    const docRef = doc(db, 'settings', 'passwordPolicy')
    const docSnap = await getDoc(docRef)

    if (docSnap.exists()) {
      return docSnap.data() as PasswordPolicy
    }

    return DEFAULT_PASSWORD_POLICY
  } catch (error) {
    console.error('Error getting password policy:', error)
    return DEFAULT_PASSWORD_POLICY
  }
}

/**
 * Update password policy
 */
export const updatePasswordPolicy = async (policy: PasswordPolicy): Promise<void> => {
  try {
    const docRef = doc(db, 'settings', 'passwordPolicy')
    await updateDoc(docRef, {
      ...policy,
      updatedAt: Timestamp.fromDate(new Date()),
    })

    await logActivity({
      userId: 'system',
      userName: 'System',
      userEmail: 'system@admin.local',
      action: 'edit',
      resource: 'setting',
      resourceId: 'passwordPolicy',
      description: 'Password policy updated',
      status: 'success',
    })
  } catch (error) {
    console.error('Error updating password policy:', error)
    throw error
  }
}

/**
 * Validate password against policy
 */
export const validatePassword = async (password: string): Promise<PasswordStrengthResult> => {
  const policy = await getPasswordPolicy()
  const feedback: string[] = []
  const issues: string[] = []
  let score = 0

  // Length check
  if (password.length >= policy.minLength) {
    score += 1
    feedback.push(`✓ Password is at least ${policy.minLength} characters`)
  } else {
    issues.push(`Password must be at least ${policy.minLength} characters`)
  }

  // Uppercase check
  if (policy.requireUppercase) {
    if (/[A-Z]/.test(password)) {
      score += 1
      feedback.push('✓ Contains uppercase letters')
    } else {
      issues.push('Must contain at least one uppercase letter')
    }
  }

  // Lowercase check
  if (policy.requireLowercase) {
    if (/[a-z]/.test(password)) {
      score += 1
      feedback.push('✓ Contains lowercase letters')
    } else {
      issues.push('Must contain at least one lowercase letter')
    }
  }

  // Number check
  if (policy.requireNumbers) {
    if (/[0-9]/.test(password)) {
      score += 1
      feedback.push('✓ Contains numbers')
    } else {
      issues.push('Must contain at least one number')
    }
  }

  // Special character check
  if (policy.requireSpecialChars) {
    const specialCharRegex = new RegExp(`[${policy.specialChars.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&')}]`)
    if (specialCharRegex.test(password)) {
      score += 1
      feedback.push('✓ Contains special characters')
    } else {
      issues.push(`Must contain at least one special character: ${policy.specialChars}`)
    }
  }

  // Determine strength
  let strength: PasswordStrengthResult['strength'] = 'very-weak'
  if (score <= 1) strength = 'very-weak'
  else if (score <= 2) strength = 'weak'
  else if (score <= 3) strength = 'fair'
  else if (score <= 4) strength = 'good'
  else strength = 'strong'

  return {
    score,
    strength,
    feedback,
    issues,
  }
}

/**
 * Check password history (ensure not reusing old passwords)
 */
export const checkPasswordHistory = async (userId: string, newPasswordHash: string): Promise<boolean> => {
  try {
    const policy = await getPasswordPolicy()
    const q = query(
      collection(db, `users/${userId}/passwordHistory`),
      orderBy('createdAt', 'desc'),
      fbLimit(policy.historyLimit)
    )

    const snapshot = await getDocs(q)
    for (const doc of snapshot.docs) {
      const history = doc.data() as PasswordHistory
      if (history.hashedPassword === newPasswordHash) {
        return false // Password was recently used
      }
    }

    return true // Password is OK to use
  } catch (error) {
    console.error('Error checking password history:', error)
    return true
  }
}

/**
 * Add password to history
 */
export const addPasswordToHistory = async (userId: string, hashedPassword: string): Promise<void> => {
  try {
    const policy = await getPasswordPolicy()
    const now = new Date()

    const historyRef = collection(db, `users/${userId}/passwordHistory`)
    await addDoc(historyRef, {
      hashedPassword,
      createdAt: Timestamp.fromDate(now),
      timestamp: now.getTime(),
    })

    // Clean up old entries beyond limit
    const q = query(historyRef, orderBy('createdAt', 'desc'), fbLimit(policy.historyLimit + 1))
    const snapshot = await getDocs(q)
    const docsToDelete = snapshot.docs.slice(policy.historyLimit)

    for (const docSnap of docsToDelete) {
      await deleteDoc(docSnap.ref)
    }
  } catch (error) {
    console.error('Error adding password to history:', error)
    throw error
  }
}

/**
 * Create password reset token
 */
export const createPasswordResetToken = async (userId: string, userEmail: string): Promise<string> => {
  try {
    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

    const resetRef = collection(db, 'passwordResets')
    const docRef = await addDoc(resetRef, {
      userId,
      userEmail,
      token,
      expiresAt: Timestamp.fromDate(expiresAt),
      used: false,
      createdAt: Timestamp.fromDate(new Date()),
    })

    await logActivity({
      userId,
      userName: userEmail,
      userEmail,
      action: 'password_reset',
      resource: 'profile',
      description: 'Password reset token created',
      status: 'success',
    })

    return token
  } catch (error) {
    console.error('Error creating password reset token:', error)
    throw error
  }
}

/**
 * Verify password reset token
 */
export const verifyPasswordResetToken = async (token: string): Promise<PasswordReset | null> => {
  try {
    const q = query(
      collection(db, 'passwordResets'),
      where('token', '==', token),
      where('used', '==', false)
    )

    const snapshot = await getDocs(q)
    if (snapshot.empty) return null

    const resetDoc = snapshot.docs[0]
    const reset = resetDoc.data() as any

    const expiresAt = reset.expiresAt?.toDate?.() || new Date(reset.expiresAt)

    if (expiresAt < new Date()) {
      return null // Token expired
    }

    return {
      id: resetDoc.id,
      ...reset,
      expiresAt,
      createdAt: reset.createdAt?.toDate?.() || new Date(reset.createdAt),
    } as PasswordReset
  } catch (error) {
    console.error('Error verifying password reset token:', error)
    return null
  }
}

/**
 * Complete password reset
 */
export const completePasswordReset = async (resetId: string, hashedNewPassword: string): Promise<void> => {
  try {
    const resetRef = doc(db, 'passwordResets', resetId)
    const resetSnap = await getDoc(resetRef)

    if (!resetSnap.exists()) throw new Error('Reset token not found')

    const reset = resetSnap.data() as any

    // Update reset token as used
    await updateDoc(resetRef, {
      used: true,
      completedAt: Timestamp.fromDate(new Date()),
    })

    // Update user password in users collection
    const userRef = doc(db, 'users', reset.userId)
    await updateDoc(userRef, {
      passwordHash: hashedNewPassword,
      lastPasswordChange: Timestamp.fromDate(new Date()),
      passwordExpiry: Timestamp.fromDate(
        new Date(Date.now() + (await getPasswordPolicy()).expiryDays * 24 * 60 * 60 * 1000)
      ),
      requiresPasswordChange: false,
    })

    // Add to password history
    await addPasswordToHistory(reset.userId, hashedNewPassword)

    await logActivity({
      userId: reset.userId,
      userName: reset.userEmail,
      userEmail: reset.userEmail,
      action: 'password_reset',
      resource: 'profile',
      description: 'Password reset completed',
      status: 'success',
    })
  } catch (error) {
    console.error('Error completing password reset:', error)
    throw error
  }
}

/**
 * Get password status for user
 */
export const getUserPasswordStatus = async (userId: string): Promise<UserPasswordStatus> => {
  try {
    const policy = await getPasswordPolicy()
    const userRef = doc(db, 'users', userId)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) {
      throw new Error('User not found')
    }

    const user = userSnap.data() as any
    const lastChanged = user.lastPasswordChange?.toDate?.() || null
    const passwordExpiry = user.passwordExpiry?.toDate?.() || null

    const now = new Date()
    let daysUntilExpiry = 0
    let isExpired = false

    if (passwordExpiry) {
      daysUntilExpiry = Math.ceil((passwordExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      isExpired = daysUntilExpiry < 0
    }

    const lockoutUntil = user.lockoutUntil?.toDate?.() || null
    const isLocked = lockoutUntil ? lockoutUntil > now : false

    return {
      userId,
      lastChanged,
      expiresAt: passwordExpiry,
      daysUntilExpiry,
      isExpired,
      needsReset: user.requiresPasswordChange || false,
      lockoutUntil,
      isLocked,
      failedAttempts: user.failedLoginAttempts || 0,
      historyCount: 0, // Would need separate count logic
    }
  } catch (error) {
    console.error('Error getting user password status:', error)
    throw error
  }
}

/**
 * Force password change for user
 */
export const forcePasswordChange = async (userId: string, reason: string): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) throw new Error('User not found')

    await updateDoc(userRef, {
      requiresPasswordChange: true,
    })

    const user = userSnap.data() as any

    await logActivity({
      userId: 'system',
      userName: 'System',
      userEmail: 'system@admin.local',
      action: 'password_reset',
      resource: 'user',
      resourceId: userId,
      resourceName: user.name,
      description: `Force password change: ${reason}`,
      status: 'success',
    })
  } catch (error) {
    console.error('Error forcing password change:', error)
    throw error
  }
}

/**
 * Check and handle password expiry
 */
export const checkPasswordExpiry = async (userId: string): Promise<boolean> => {
  try {
    const status = await getUserPasswordStatus(userId)
    return status.isExpired || status.needsReset
  } catch (error) {
    console.error('Error checking password expiry:', error)
    return false
  }
}

/**
 * Record failed login attempt
 */
export const recordFailedLoginAttempt = async (userId: string): Promise<void> => {
  try {
    const policy = await getPasswordPolicy()
    const userRef = doc(db, 'users', userId)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) return

    const user = userSnap.data() as any
    const failedAttempts = (user.failedLoginAttempts || 0) + 1

    let lockoutUntil = user.lockoutUntil?.toDate?.() || null

    // Lock account if max attempts reached
    if (failedAttempts >= policy.lockoutAttempts) {
      lockoutUntil = new Date(Date.now() + policy.lockoutDuration * 60 * 1000)
    }

    await updateDoc(userRef, {
      failedLoginAttempts: failedAttempts,
      ...(lockoutUntil ? { lockoutUntil: Timestamp.fromDate(lockoutUntil) } : {}),
    })

    if (failedAttempts >= policy.lockoutAttempts) {
      await logActivity({
        userId,
        userName: user.name,
        userEmail: user.email,
        action: 'login',
        resource: 'profile',
        description: `Account locked after ${failedAttempts} failed login attempts`,
        status: 'failed',
      })
    }
  } catch (error) {
    console.error('Error recording failed login attempt:', error)
  }
}

/**
 * Record successful login
 */
export const recordSuccessfulLogin = async (userId: string): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId)
    await updateDoc(userRef, {
      failedLoginAttempts: 0,
      lastLogin: Timestamp.fromDate(new Date()),
      lockoutUntil: null,
    })
  } catch (error) {
    console.error('Error recording successful login:', error)
  }
}

/**
 * Unlock user account
 */
export const unlockUserAccount = async (userId: string): Promise<void> => {
  try {
    const userRef = doc(db, 'users', userId)
    const userSnap = await getDoc(userRef)

    if (!userSnap.exists()) throw new Error('User not found')

    await updateDoc(userRef, {
      failedLoginAttempts: 0,
      lockoutUntil: null,
    })

    const user = userSnap.data() as any

    await logActivity({
      userId: 'system',
      userName: 'System',
      userEmail: 'system@admin.local',
      action: 'status_change',
      resource: 'user',
      resourceId: userId,
      resourceName: user.name,
      description: 'User account unlocked',
      status: 'success',
    })
  } catch (error) {
    console.error('Error unlocking user account:', error)
    throw error
  }
}

/**
 * Get expired passwords list
 */
export const getExpiredPasswords = async (limitCount: number = 50): Promise<UserPasswordStatus[]> => {
  try {
    const q = query(
      collection(db, 'users'),
      where('passwordExpiry', '<', Timestamp.fromDate(new Date())),
      fbLimit(limitCount)
    )

    const snapshot = await getDocs(q)
    const expiredUsers: UserPasswordStatus[] = []

    for (const userDoc of snapshot.docs) {
      const status = await getUserPasswordStatus(userDoc.id)
      if (status.isExpired) {
        expiredUsers.push(status)
      }
    }

    return expiredUsers
  } catch (error) {
    console.error('Error getting expired passwords:', error)
    return []
  }
}

/**
 * Get users needing password change
 */
export const getUsersNeedingPasswordChange = async (limitCount: number = 50): Promise<UserPasswordStatus[]> => {
  try {
    const q = query(
      collection(db, 'users'),
      where('requiresPasswordChange', '==', true),
      fbLimit(limitCount)
    )

    const snapshot = await getDocs(q)
    const users: UserPasswordStatus[] = []

    for (const userDoc of snapshot.docs) {
      const status = await getUserPasswordStatus(userDoc.id)
      users.push(status)
    }

    return users
  } catch (error) {
    console.error('Error getting users needing password change:', error)
    return []
  }
}

/**
 * Get locked user accounts
 */
export const getLockedUserAccounts = async (limitCount: number = 50): Promise<UserPasswordStatus[]> => {
  try {
    const q = query(collection(db, 'users'), fbLimit(limitCount))

    const snapshot = await getDocs(q)
    const lockedUsers: UserPasswordStatus[] = []

    for (const userDoc of snapshot.docs) {
      const status = await getUserPasswordStatus(userDoc.id)
      if (status.isLocked) {
        lockedUsers.push(status)
      }
    }

    return lockedUsers
  } catch (error) {
    console.error('Error getting locked user accounts:', error)
    return []
  }
}
