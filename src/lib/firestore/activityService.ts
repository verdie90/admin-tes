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
  deleteDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'

// ============= TYPES =============

export interface ActivityLog {
  id: string
  userId: string
  userName: string
  userEmail: string
  action: 'login' | 'logout' | 'create' | 'edit' | 'delete' | 'export' | 'import' | 'password_reset' | 'status_change' | 'bulk_operation'
  resource: 'user' | 'role' | 'permission' | 'language' | 'setting' | 'profile'
  resourceId?: string
  resourceName?: string
  description: string
  status: 'success' | 'failed'
  ipAddress?: string
  userAgent?: string
  deviceInfo?: string
  changes?: {
    before?: Record<string, any>
    after?: Record<string, any>
  }
  errorMessage?: string
  duration?: number
  metadata?: Record<string, any>
  createdAt: Date
  timestamp: number
}

export interface ActivityStats {
  totalActivities: number
  successCount: number
  failedCount: number
  loginCount: number
  logoutCount: number
  createCount: number
  editCount: number
  deleteCount: number
  uniqueUsers: number
  lastActivityDate: Date | null
}

export interface ActivityFilter {
  userId?: string
  action?: ActivityLog['action']
  resource?: ActivityLog['resource']
  status?: 'success' | 'failed'
  startDate?: Date
  endDate?: Date
  searchQuery?: string
}

// ============= SERVICE FUNCTIONS =============

/**
 * Log an activity to Firestore
 */
export const logActivity = async (activity: Omit<ActivityLog, 'id' | 'createdAt' | 'timestamp'>): Promise<string> => {
  try {
    const now = new Date()
    const activityDoc = {
      ...activity,
      createdAt: Timestamp.fromDate(now),
      timestamp: now.getTime(),
    }

    const docRef = await addDoc(collection(db, 'activity'), activityDoc)
    return docRef.id
  } catch (error) {
    console.error('Error logging activity:', error)
    throw error
  }
}

/**
 * Get all activities with filtering
 */
export const getActivities = async (pageSize: number = 50, filters?: ActivityFilter): Promise<{ activities: ActivityLog[]; totalCount: number }> => {
  try {
    let q = query(collection(db, 'activity'), orderBy('createdAt', 'desc'), fbLimit(pageSize))

    // Apply filters if provided
    if (filters?.userId || filters?.action || filters?.resource || filters?.status) {
      const filterConstraints: any[] = [orderBy('createdAt', 'desc')]

      if (filters.userId) filterConstraints.push(where('userId', '==', filters.userId))
      if (filters.action) filterConstraints.push(where('action', '==', filters.action))
      if (filters.resource) filterConstraints.push(where('resource', '==', filters.resource))
      if (filters.status) filterConstraints.push(where('status', '==', filters.status))

      filterConstraints.push(fbLimit(pageSize))
      q = query(collection(db, 'activity'), ...filterConstraints)
    }

    const snapshot = await getDocs(q)
    const activities = snapshot.docs.map((doc) => {
      const data = doc.data() as any
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
      } as ActivityLog
    })

    return {
      activities,
      totalCount: snapshot.size,
    }
  } catch (error) {
    console.error('Error getting activities:', error)
    throw error
  }
}

/**
 * Get activity statistics
 */
export const getActivityStats = async (days: number = 30): Promise<ActivityStats> => {
  try {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    const q = query(collection(db, 'activity'), where('createdAt', '>=', Timestamp.fromDate(startDate)))

    const snapshot = await getDocs(q)

    let stats: ActivityStats = {
      totalActivities: snapshot.size,
      successCount: 0,
      failedCount: 0,
      loginCount: 0,
      logoutCount: 0,
      createCount: 0,
      editCount: 0,
      deleteCount: 0,
      uniqueUsers: 0,
      lastActivityDate: null,
    }

    const uniqueUsers = new Set<string>()

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as any
      if (data.status === 'success') stats.successCount++
      if (data.status === 'failed') stats.failedCount++
      if (data.action === 'login') stats.loginCount++
      if (data.action === 'logout') stats.logoutCount++
      if (data.action === 'create') stats.createCount++
      if (data.action === 'edit') stats.editCount++
      if (data.action === 'delete') stats.deleteCount++

      uniqueUsers.add(data.userId)

      const activityDate = data.createdAt?.toDate?.() || new Date(data.timestamp)
      if (!stats.lastActivityDate || activityDate > stats.lastActivityDate) {
        stats.lastActivityDate = activityDate
      }
    })

    stats.uniqueUsers = uniqueUsers.size

    return stats
  } catch (error) {
    console.error('Error getting activity stats:', error)
    throw error
  }
}

/**
 * Get user's recent activities
 */
export const getUserActivities = async (userId: string, limitCount: number = 50): Promise<ActivityLog[]> => {
  try {
    const q = query(collection(db, 'activity'), where('userId', '==', userId), orderBy('createdAt', 'desc'), fbLimit(limitCount))

    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => {
      const data = doc.data() as any
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
      } as ActivityLog
    })
  } catch (error) {
    console.error('Error getting user activities:', error)
    throw error
  }
}

/**
 * Get resource change history
 */
export const getResourceHistory = async (
  resource: 'user' | 'role' | 'permission' | 'language' | 'setting',
  resourceId: string,
  limitCount: number = 50
): Promise<ActivityLog[]> => {
  try {
    const q = query(
      collection(db, 'activity'),
      where('resource', '==', resource),
      where('resourceId', '==', resourceId),
      where('status', '==', 'success'),
      orderBy('createdAt', 'desc'),
      fbLimit(limitCount)
    )

    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => {
      const data = doc.data() as any
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
      } as ActivityLog
    })
  } catch (error) {
    console.error('Error getting resource history:', error)
    throw error
  }
}

/**
 * Get failed activities for audit
 */
export const getFailedActivities = async (days: number = 7, limitCount: number = 100): Promise<ActivityLog[]> => {
  try {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    const q = query(
      collection(db, 'activity'),
      where('status', '==', 'failed'),
      where('createdAt', '>=', Timestamp.fromDate(startDate)),
      orderBy('createdAt', 'desc'),
      fbLimit(limitCount)
    )

    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => {
      const data = doc.data() as any
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
      } as ActivityLog
    })
  } catch (error) {
    console.error('Error getting failed activities:', error)
    throw error
  }
}

/**
 * Search activities by query
 */
export const searchActivities = async (searchQuery: string, limitCount: number = 50): Promise<ActivityLog[]> => {
  try {
    // Firestore doesn't support full-text search, so fetch and filter client-side
    const q = query(collection(db, 'activity'), orderBy('createdAt', 'desc'), fbLimit(limitCount * 2))

    const snapshot = await getDocs(q)
    const searchLower = searchQuery.toLowerCase()

    return snapshot.docs
      .map((doc) => {
        const data = doc.data() as any
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
        } as ActivityLog
      })
      .filter(
        (activity) =>
          activity.userName.toLowerCase().includes(searchLower) ||
          activity.userEmail.toLowerCase().includes(searchLower) ||
          activity.description.toLowerCase().includes(searchLower) ||
          (activity.resourceName?.toLowerCase().includes(searchLower) || false)
      )
      .slice(0, limitCount)
  } catch (error) {
    console.error('Error searching activities:', error)
    throw error
  }
}

/**
 * Get login history for a user
 */
export const getUserLoginHistory = async (userId: string, limitCount: number = 30): Promise<ActivityLog[]> => {
  try {
    const q = query(
      collection(db, 'activity'),
      where('userId', '==', userId),
      where('action', '==', 'login'),
      orderBy('createdAt', 'desc'),
      fbLimit(limitCount)
    )

    const snapshot = await getDocs(q)
    return snapshot.docs.map((doc) => {
      const data = doc.data() as any
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate?.() || new Date(data.timestamp),
      } as ActivityLog
    })
  } catch (error) {
    console.error('Error getting login history:', error)
    throw error
  }
}

/**
 * Export activities to CSV format
 */
export const exportActivitiesToCSV = async (filters?: ActivityFilter): Promise<string> => {
  try {
    const { activities } = await getActivities(1000, filters)

    // CSV Header
    const headers = ['ID', 'Date', 'Time', 'User', 'Email', 'Action', 'Resource', 'Status', 'Description', 'IP Address', 'Device']
    const csv = [headers.join(',')]

    // CSV Data
    activities.forEach((activity) => {
      const date = activity.createdAt.toLocaleDateString()
      const time = activity.createdAt.toLocaleTimeString()
      const row = [
        activity.id,
        date,
        time,
        `"${activity.userName}"`,
        activity.userEmail,
        activity.action,
        activity.resource,
        activity.status,
        `"${activity.description}"`,
        activity.ipAddress || '-',
        activity.deviceInfo || '-',
      ]
      csv.push(row.join(','))
    })

    return csv.join('\n')
  } catch (error) {
    console.error('Error exporting activities:', error)
    throw error
  }
}

/**
 * Cleanup old activities (older than specified days)
 */
export const cleanupOldActivities = async (olderThanDays: number = 90): Promise<number> => {
  try {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

    const q = query(collection(db, 'activity'), where('createdAt', '<', Timestamp.fromDate(cutoffDate)))

    const snapshot = await getDocs(q)
    let deletedCount = 0

    for (const docSnap of snapshot.docs) {
      await deleteDoc(doc(db, 'activity', docSnap.id))
      deletedCount++
    }

    console.log(`Cleaned up ${deletedCount} old activities`)
    return deletedCount
  } catch (error) {
    console.error('Error cleaning up old activities:', error)
    throw error
  }
}

/**
 * Get activity heatmap data (for dashboard)
 */
export const getActivityHeatmap = async (days: number = 30): Promise<Record<string, number>> => {
  try {
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)

    const q = query(collection(db, 'activity'), where('createdAt', '>=', Timestamp.fromDate(startDate)), orderBy('createdAt', 'desc'))

    const snapshot = await getDocs(q)
    const heatmap: Record<string, number> = {}

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as any
      const date = (data.createdAt?.toDate?.() || new Date(data.timestamp)).toLocaleDateString('en-CA') // YYYY-MM-DD format
      heatmap[date] = (heatmap[date] || 0) + 1
    })

    return heatmap
  } catch (error) {
    console.error('Error getting activity heatmap:', error)
    throw error
  }
}
