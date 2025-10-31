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
  orderBy,
  Timestamp,
  writeBatch,
  QueryConstraint,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'

// ============= TYPES & INTERFACES =============

export interface UserProfile {
  id?: string
  email: string
  name: string
  role: 'ADMIN' | 'MODERATOR' | 'USER'
  status: 'active' | 'inactive' | 'suspended'
  avatar?: string
  lastLogin?: Date
  joinDate?: Date
  createdAt?: Date
  updatedAt?: Date
  createdBy?: string
  updatedBy?: string
  phone?: string
  department?: string
  bio?: string
  preferences?: UserPreferences
}

export interface UserPreferences {
  defaultRole?: 'ADMIN' | 'MODERATOR' | 'USER'
  passwordExpiry?: number
  emailNotifications?: boolean
  twoFactorEnabled?: boolean
  theme?: 'light' | 'dark'
  language?: string
}

export interface UserStats {
  totalUsers: number
  activeUsers: number
  inactiveUsers: number
  suspendedUsers: number
  adminCount: number
  moderatorCount: number
  userCount: number
}

export interface UserResponse {
  success: boolean
  message: string
  data?: UserProfile | UserProfile[]
  error?: string
}

export interface UsersResponse {
  success: boolean
  message: string
  data?: UserProfile[]
  stats?: UserStats
  total?: number
  error?: string
}

// ============= USER PREFERENCES DEFAULTS =============

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultRole: 'USER',
  passwordExpiry: 90,
  emailNotifications: true,
  twoFactorEnabled: false,
  theme: 'light',
  language: 'en',
}

// ============= CRUD FUNCTIONS =============

/**
 * Get all users from Firestore
 * @returns UsersResponse with array of users
 */
export const getAllUsers = async (): Promise<UsersResponse> => {
  try {
    const usersRef = collection(db, 'users')
    const q = query(usersRef, orderBy('createdAt', 'desc'))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: true,
        message: 'No users found',
        data: [],
        stats: {
          totalUsers: 0,
          activeUsers: 0,
          inactiveUsers: 0,
          suspendedUsers: 0,
          adminCount: 0,
          moderatorCount: 0,
          userCount: 0,
        },
        total: 0,
      }
    }

    const users = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
      lastLogin: doc.data().lastLogin?.toDate(),
      joinDate: doc.data().joinDate?.toDate(),
    })) as UserProfile[]

    // Calculate stats
    const stats = calculateUserStats(users)

    return {
      success: true,
      message: `Retrieved ${users.length} users`,
      data: users,
      stats,
      total: users.length,
    }
  } catch (error) {
    console.error('Error getting users:', error)
    return {
      success: false,
      message: 'Failed to retrieve users',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get user by ID
 * @param userId - User document ID
 * @returns UserResponse with single user
 */
export const getUserById = async (userId: string): Promise<UserResponse> => {
  try {
    const userRef = doc(db, 'users', userId)
    const docSnap = await getDoc(userRef)

    if (!docSnap.exists()) {
      return {
        success: false,
        message: 'User not found',
        error: 'User with the specified ID does not exist',
      }
    }

    const userData = docSnap.data()
    const user = {
      id: docSnap.id,
      ...userData,
      createdAt: userData.createdAt?.toDate(),
      updatedAt: userData.updatedAt?.toDate(),
      lastLogin: userData.lastLogin?.toDate(),
      joinDate: userData.joinDate?.toDate(),
    } as UserProfile

    return {
      success: true,
      message: 'User retrieved successfully',
      data: user,
    }
  } catch (error) {
    console.error('Error getting user:', error)
    return {
      success: false,
      message: 'Failed to retrieve user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get user by email
 * @param email - User email address
 * @returns UserResponse with matching user
 */
export const getUserByEmail = async (email: string): Promise<UserResponse> => {
  try {
    const usersRef = collection(db, 'users')
    const q = query(usersRef, where('email', '==', email.toLowerCase()))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: false,
        message: 'User not found',
        error: `No user found with email: ${email}`,
      }
    }

    const userData = snapshot.docs[0].data()
    const user = {
      id: snapshot.docs[0].id,
      ...userData,
      createdAt: userData.createdAt?.toDate(),
      updatedAt: userData.updatedAt?.toDate(),
      lastLogin: userData.lastLogin?.toDate(),
      joinDate: userData.joinDate?.toDate(),
    } as UserProfile

    return {
      success: true,
      message: 'User retrieved successfully',
      data: user,
    }
  } catch (error) {
    console.error('Error getting user by email:', error)
    return {
      success: false,
      message: 'Failed to retrieve user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get users by role
 * @param role - Role to filter by
 * @returns UsersResponse with users in specified role
 */
export const getUsersByRole = async (role: string): Promise<UsersResponse> => {
  try {
    const usersRef = collection(db, 'users')
    const q = query(usersRef, where('role', '==', role), orderBy('createdAt', 'desc'))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: true,
        message: `No users found with role: ${role}`,
        data: [],
        total: 0,
      }
    }

    const users = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
      lastLogin: doc.data().lastLogin?.toDate(),
      joinDate: doc.data().joinDate?.toDate(),
    })) as UserProfile[]

    return {
      success: true,
      message: `Retrieved ${users.length} users with role ${role}`,
      data: users,
      total: users.length,
    }
  } catch (error) {
    console.error('Error getting users by role:', error)
    return {
      success: false,
      message: 'Failed to retrieve users by role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get users by status
 * @param status - Status to filter by
 * @returns UsersResponse with users with specified status
 */
export const getUsersByStatus = async (status: string): Promise<UsersResponse> => {
  try {
    const usersRef = collection(db, 'users')
    const q = query(usersRef, where('status', '==', status), orderBy('createdAt', 'desc'))
    const snapshot = await getDocs(q)

    if (snapshot.empty) {
      return {
        success: true,
        message: `No users found with status: ${status}`,
        data: [],
        total: 0,
      }
    }

    const users = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate(),
      updatedAt: doc.data().updatedAt?.toDate(),
      lastLogin: doc.data().lastLogin?.toDate(),
      joinDate: doc.data().joinDate?.toDate(),
    })) as UserProfile[]

    return {
      success: true,
      message: `Retrieved ${users.length} users with status ${status}`,
      data: users,
      total: users.length,
    }
  } catch (error) {
    console.error('Error getting users by status:', error)
    return {
      success: false,
      message: 'Failed to retrieve users by status',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Create new user
 * @param userData - User data to create
 * @param createdById - User ID creating the user
 * @returns UserResponse with created user
 */
export const createUser = async (
  userData: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt' | 'joinDate' | 'createdBy' | 'updatedBy'>,
  createdById?: string
): Promise<UserResponse> => {
  try {
    // Check if email already exists
    const existingUser = await getUserByEmail(userData.email)
    if (existingUser.success) {
      return {
        success: false,
        message: 'Email already exists',
        error: `A user with email "${userData.email}" already exists`,
      }
    }

    const usersRef = collection(db, 'users')
    const newUser = {
      ...userData,
      email: userData.email.toLowerCase(),
      joinDate: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdBy: createdById || 'system',
      updatedBy: createdById || 'system',
      preferences: userData.preferences || DEFAULT_USER_PREFERENCES,
    }

    const docRef = await addDoc(usersRef, newUser)

    return {
      success: true,
      message: 'User created successfully',
      data: {
        id: docRef.id,
        ...newUser,
        createdAt: new Date(),
        updatedAt: new Date(),
        joinDate: new Date(),
      },
    }
  } catch (error) {
    console.error('Error creating user:', error)
    return {
      success: false,
      message: 'Failed to create user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update user
 * @param userId - User document ID
 * @param updates - Partial user data to update
 * @param updatedById - User ID performing the update
 * @returns UserResponse with updated user
 */
export const updateUser = async (
  userId: string,
  updates: Partial<Omit<UserProfile, 'id' | 'createdAt' | 'createdBy' | 'joinDate'>>,
  updatedById?: string
): Promise<UserResponse> => {
  try {
    const userRef = doc(db, 'users', userId)

    // Check if user exists
    const userSnap = await getDoc(userRef)
    if (!userSnap.exists()) {
      return {
        success: false,
        message: 'User not found',
        error: 'User with the specified ID does not exist',
      }
    }

    // Check if email is being updated and if it's already taken
    if (updates.email && updates.email !== userSnap.data().email) {
      const existingUser = await getUserByEmail(updates.email)
      if (existingUser.success && Array.isArray(existingUser.data)) {
        return {
          success: false,
          message: 'Email already exists',
          error: `Email "${updates.email}" is already in use`,
        }
      }
      if (existingUser.success && !Array.isArray(existingUser.data) && existingUser.data?.id !== userId) {
        return {
          success: false,
          message: 'Email already exists',
          error: `Email "${updates.email}" is already in use`,
        }
      }
    }

    const updateData = {
      ...updates,
      email: updates.email ? updates.email.toLowerCase() : undefined,
      updatedAt: Timestamp.now(),
      updatedBy: updatedById || 'system',
    }

    // Remove undefined values
    Object.keys(updateData).forEach((key) => {
      if (updateData[key as keyof typeof updateData] === undefined) {
        delete updateData[key as keyof typeof updateData]
      }
    })

    await updateDoc(userRef, updateData)

    // Get updated user
    const updatedSnap = await getDoc(userRef)
    const updatedData = updatedSnap.data()
    const updatedUser = {
      id: updatedSnap.id,
      ...updatedData,
      createdAt: updatedData?.createdAt?.toDate(),
      updatedAt: updatedData?.updatedAt?.toDate(),
      lastLogin: updatedData?.lastLogin?.toDate(),
      joinDate: updatedData?.joinDate?.toDate(),
    } as UserProfile

    return {
      success: true,
      message: 'User updated successfully',
      data: updatedUser,
    }
  } catch (error) {
    console.error('Error updating user:', error)
    return {
      success: false,
      message: 'Failed to update user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Delete user
 * @param userId - User document ID
 * @returns UserResponse indicating success
 */
export const deleteUser = async (userId: string): Promise<UserResponse> => {
  try {
    const userRef = doc(db, 'users', userId)

    // Check if user exists
    const userSnap = await getDoc(userRef)
    if (!userSnap.exists()) {
      return {
        success: false,
        message: 'User not found',
        error: 'User with the specified ID does not exist',
      }
    }

    // Prevent deleting only admin
    const adminCountResponse = await getUsersByRole('ADMIN')
    if (adminCountResponse.total === 1 && userSnap.data().role === 'ADMIN') {
      return {
        success: false,
        message: 'Cannot delete last admin',
        error: 'System must have at least one admin user',
      }
    }

    await deleteDoc(userRef)

    return {
      success: true,
      message: 'User deleted successfully',
    }
  } catch (error) {
    console.error('Error deleting user:', error)
    return {
      success: false,
      message: 'Failed to delete user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update user last login
 * @param userId - User document ID
 * @returns UserResponse
 */
export const updateUserLastLogin = async (userId: string): Promise<UserResponse> => {
  try {
    const userRef = doc(db, 'users', userId)

    await updateDoc(userRef, {
      lastLogin: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })

    const updatedSnap = await getDoc(userRef)
    const updatedData = updatedSnap.data()
    const updatedUser = {
      id: updatedSnap.id,
      ...updatedData,
      createdAt: updatedData?.createdAt?.toDate(),
      updatedAt: updatedData?.updatedAt?.toDate(),
      lastLogin: updatedData?.lastLogin?.toDate(),
      joinDate: updatedData?.joinDate?.toDate(),
    } as UserProfile

    return {
      success: true,
      message: 'Last login updated',
      data: updatedUser,
    }
  } catch (error) {
    console.error('Error updating last login:', error)
    return {
      success: false,
      message: 'Failed to update last login',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update user role
 * @param userId - User document ID
 * @param newRole - New role to assign
 * @param updatedById - User ID performing the update
 * @returns UserResponse
 */
export const updateUserRole = async (userId: string, newRole: string, updatedById?: string): Promise<UserResponse> => {
  try {
    return await updateUser(userId, { role: newRole as any }, updatedById)
  } catch (error) {
    console.error('Error updating user role:', error)
    return {
      success: false,
      message: 'Failed to update user role',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update user status
 * @param userId - User document ID
 * @param newStatus - New status to assign
 * @param updatedById - User ID performing the update
 * @returns UserResponse
 */
export const updateUserStatus = async (userId: string, newStatus: string, updatedById?: string): Promise<UserResponse> => {
  try {
    return await updateUser(userId, { status: newStatus as any }, updatedById)
  } catch (error) {
    console.error('Error updating user status:', error)
    return {
      success: false,
      message: 'Failed to update user status',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get user statistics
 * @returns UsersResponse with statistics
 */
export const getUserStats = async (): Promise<UsersResponse> => {
  try {
    const usersResponse = await getAllUsers()

    if (!usersResponse.success || !usersResponse.data) {
      return {
        success: false,
        message: 'Failed to calculate statistics',
        error: 'Could not retrieve users',
      }
    }

    const stats = calculateUserStats(usersResponse.data)

    return {
      success: true,
      message: 'User statistics calculated',
      stats,
    }
  } catch (error) {
    console.error('Error getting user stats:', error)
    return {
      success: false,
      message: 'Failed to calculate statistics',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Calculate user statistics from user array
 * @param users - Array of users
 * @returns UserStats object
 */
export const calculateUserStats = (users: UserProfile[]): UserStats => {
  return {
    totalUsers: users.length,
    activeUsers: users.filter((u) => u.status === 'active').length,
    inactiveUsers: users.filter((u) => u.status === 'inactive').length,
    suspendedUsers: users.filter((u) => u.status === 'suspended').length,
    adminCount: users.filter((u) => u.role === 'ADMIN').length,
    moderatorCount: users.filter((u) => u.role === 'MODERATOR').length,
    userCount: users.filter((u) => u.role === 'USER').length,
  }
}

/**
 * Get active users (status: active)
 * @returns UsersResponse with active users
 */
export const getActiveUsers = async (): Promise<UsersResponse> => {
  return getUsersByStatus('active')
}

/**
 * Get inactive users (status: inactive)
 * @returns UsersResponse with inactive users
 */
export const getInactiveUsers = async (): Promise<UsersResponse> => {
  return getUsersByStatus('inactive')
}

/**
 * Suspend user
 * @param userId - User document ID
 * @param updatedById - User ID performing the action
 * @returns UserResponse
 */
export const suspendUser = async (userId: string, updatedById?: string): Promise<UserResponse> => {
  try {
    return await updateUserStatus(userId, 'suspended', updatedById)
  } catch (error) {
    console.error('Error suspending user:', error)
    return {
      success: false,
      message: 'Failed to suspend user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Activate user
 * @param userId - User document ID
 * @param updatedById - User ID performing the action
 * @returns UserResponse
 */
export const activateUser = async (userId: string, updatedById?: string): Promise<UserResponse> => {
  try {
    return await updateUserStatus(userId, 'active', updatedById)
  } catch (error) {
    console.error('Error activating user:', error)
    return {
      success: false,
      message: 'Failed to activate user',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
