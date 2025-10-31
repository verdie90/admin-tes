import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  getDoc,
  Timestamp,
  deleteDoc,
  onSnapshot,
  QuerySnapshot,
  DocumentSnapshot,
} from 'firebase/firestore'
import { db } from '../firebase/config'

const SESSIONS_COLLECTION = 'sessions'

export interface Session {
  id?: string
  userId: string
  deviceName: string
  deviceType: 'web' | 'mobile' | 'tablet' | 'desktop'
  ipAddress: string
  userAgent: string
  location?: string
  isActive: boolean
  lastActivity: Date
  createdAt: Date
  updatedAt: Date
}

export interface SessionResponse {
  success: boolean
  message: string
  data?: Session | Session[]
  error?: string
}

/**
 * Generate device info from user agent
 */
function parseUserAgent(userAgent: string): { deviceName: string; deviceType: Session['deviceType'] } {
  let deviceName = 'Unknown Device'
  let deviceType: Session['deviceType'] = 'web'

  // Detect device type
  if (/mobile|android|iphone/i.test(userAgent)) {
    deviceType = 'mobile'
    deviceName = /iPhone/i.test(userAgent) ? 'iPhone' : 'Android Device'
  } else if (/tablet|ipad/i.test(userAgent)) {
    deviceType = 'tablet'
    deviceName = 'Tablet'
  }

  // Detect browser/OS
  if (/Chrome/i.test(userAgent)) {
    deviceName += ' - Chrome'
  } else if (/Safari/i.test(userAgent)) {
    deviceName += ' - Safari'
  } else if (/Firefox/i.test(userAgent)) {
    deviceName += ' - Firefox'
  } else if (/Edge/i.test(userAgent)) {
    deviceName += ' - Edge'
  }

  return { deviceName, deviceType }
}

/**
 * Create a new session
 */
export async function createSession(
  userId: string,
  ipAddress: string,
  userAgent: string,
  location?: string
): Promise<SessionResponse> {
  try {
    const { deviceName, deviceType } = parseUserAgent(userAgent)

    const sessionsRef = collection(db, SESSIONS_COLLECTION)
    const newSession = {
      userId,
      deviceName,
      deviceType,
      ipAddress,
      userAgent,
      location: location || 'Unknown',
      isActive: true,
      lastActivity: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    }

    const docRef = await addDoc(sessionsRef, newSession)

    const session: Session = {
      id: docRef.id,
      ...newSession,
      lastActivity: newSession.lastActivity.toDate(),
      createdAt: newSession.createdAt.toDate(),
      updatedAt: newSession.updatedAt.toDate(),
    }

    return {
      success: true,
      message: 'Session created successfully',
      data: session,
    }
  } catch (error) {
    console.error('Error creating session:', error)
    return {
      success: false,
      message: 'Failed to create session',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get all sessions for a user
 */
export async function getUserSessions(userId: string): Promise<SessionResponse> {
  try {
    const sessionsRef = collection(db, SESSIONS_COLLECTION)
    const q = query(sessionsRef, where('userId', '==', userId))
    const querySnapshot = await getDocs(q)

    const sessions: Session[] = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      userId: doc.data().userId,
      deviceName: doc.data().deviceName,
      deviceType: doc.data().deviceType,
      ipAddress: doc.data().ipAddress,
      userAgent: doc.data().userAgent,
      location: doc.data().location,
      isActive: doc.data().isActive,
      lastActivity: doc.data().lastActivity.toDate(),
      createdAt: doc.data().createdAt.toDate(),
      updatedAt: doc.data().updatedAt.toDate(),
    }))

    return {
      success: true,
      message: 'Sessions retrieved successfully',
      data: sessions,
    }
  } catch (error) {
    console.error('Error getting user sessions:', error)
    return {
      success: false,
      message: 'Failed to retrieve sessions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Get session by ID
 */
export async function getSessionById(sessionId: string): Promise<SessionResponse> {
  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId)
    const sessionDoc = await getDoc(sessionRef)

    if (!sessionDoc.exists()) {
      return {
        success: false,
        message: 'Session not found',
        error: 'Session does not exist',
      }
    }

    const session: Session = {
      id: sessionDoc.id,
      userId: sessionDoc.data().userId,
      deviceName: sessionDoc.data().deviceName,
      deviceType: sessionDoc.data().deviceType,
      ipAddress: sessionDoc.data().ipAddress,
      userAgent: sessionDoc.data().userAgent,
      location: sessionDoc.data().location,
      isActive: sessionDoc.data().isActive,
      lastActivity: sessionDoc.data().lastActivity.toDate(),
      createdAt: sessionDoc.data().createdAt.toDate(),
      updatedAt: sessionDoc.data().updatedAt.toDate(),
    }

    return {
      success: true,
      message: 'Session retrieved successfully',
      data: session,
    }
  } catch (error) {
    console.error('Error getting session by id:', error)
    return {
      success: false,
      message: 'Failed to retrieve session',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Update session activity
 */
export async function updateSessionActivity(sessionId: string): Promise<SessionResponse> {
  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId)
    await updateDoc(sessionRef, {
      lastActivity: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })

    const sessionDoc = await getDoc(sessionRef)

    if (!sessionDoc.exists()) {
      return {
        success: false,
        message: 'Session not found',
        error: 'Session does not exist',
      }
    }

    const data = sessionDoc.data()
    const session: Session = {
      id: sessionDoc.id,
      userId: data.userId,
      deviceName: data.deviceName,
      deviceType: data.deviceType,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
      location: data.location,
      isActive: data.isActive,
      lastActivity: data.lastActivity.toDate(),
      createdAt: data.createdAt.toDate(),
      updatedAt: data.updatedAt.toDate(),
    }

    return {
      success: true,
      message: 'Session activity updated',
      data: session,
    }
  } catch (error) {
    console.error('Error updating session activity:', error)
    return {
      success: false,
      message: 'Failed to update session activity',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Terminate/Delete a session
 */
export async function terminateSession(sessionId: string): Promise<SessionResponse> {
  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId)
    await deleteDoc(sessionRef)

    return {
      success: true,
      message: 'Session terminated successfully',
    }
  } catch (error) {
    console.error('Error terminating session:', error)
    return {
      success: false,
      message: 'Failed to terminate session',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Terminate all sessions for a user
 */
export async function terminateAllSessions(userId: string): Promise<SessionResponse> {
  try {
    const sessionsRef = collection(db, SESSIONS_COLLECTION)
    const q = query(sessionsRef, where('userId', '==', userId))
    const querySnapshot = await getDocs(q)

    const deletePromises = querySnapshot.docs.map((doc) => deleteDoc(doc.ref))
    await Promise.all(deletePromises)

    return {
      success: true,
      message: 'All sessions terminated successfully',
    }
  } catch (error) {
    console.error('Error terminating all sessions:', error)
    return {
      success: false,
      message: 'Failed to terminate all sessions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Terminate all sessions except current one
 */
export async function terminateOtherSessions(userId: string, currentSessionId: string): Promise<SessionResponse> {
  try {
    const sessionsRef = collection(db, SESSIONS_COLLECTION)
    const q = query(sessionsRef, where('userId', '==', userId))
    const querySnapshot = await getDocs(q)

    const deletePromises = querySnapshot.docs
      .filter((doc) => doc.id !== currentSessionId)
      .map((doc) => deleteDoc(doc.ref))
    
    await Promise.all(deletePromises)

    return {
      success: true,
      message: 'Other sessions terminated successfully',
    }
  } catch (error) {
    console.error('Error terminating other sessions:', error)
    return {
      success: false,
      message: 'Failed to terminate other sessions',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Mark session as inactive
 */
export async function markSessionInactive(sessionId: string): Promise<SessionResponse> {
  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId)
    await updateDoc(sessionRef, {
      isActive: false,
      updatedAt: Timestamp.now(),
    })

    return {
      success: true,
      message: 'Session marked as inactive',
    }
  } catch (error) {
    console.error('Error marking session as inactive:', error)
    return {
      success: false,
      message: 'Failed to mark session as inactive',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Listen to session changes in real-time
 */
export function onSessionChange(
  sessionId: string,
  callback: (session: Session | null) => void
): (() => void) {
  try {
    const sessionRef = doc(db, SESSIONS_COLLECTION, sessionId)
    
    const unsubscribe = onSnapshot(sessionRef, (docSnapshot) => {
      if (docSnapshot.exists()) {
        const session: Session = {
          id: docSnapshot.id,
          userId: docSnapshot.data().userId,
          deviceName: docSnapshot.data().deviceName,
          deviceType: docSnapshot.data().deviceType,
          ipAddress: docSnapshot.data().ipAddress,
          userAgent: docSnapshot.data().userAgent,
          location: docSnapshot.data().location,
          isActive: docSnapshot.data().isActive,
          lastActivity: docSnapshot.data().lastActivity.toDate(),
          createdAt: docSnapshot.data().createdAt.toDate(),
          updatedAt: docSnapshot.data().updatedAt.toDate(),
        }
        callback(session)
      } else {
        // Session has been deleted
        callback(null)
      }
    })

    return unsubscribe
  } catch (error) {
    console.error('Error listening to session changes:', error)
    return () => {}
  }
}

/**
 * Listen to all sessions for a user in real-time
 */
export function onUserSessionsChange(
  userId: string,
  callback: (sessions: Session[]) => void
): (() => void) {
  try {
    const sessionsRef = collection(db, SESSIONS_COLLECTION)
    const q = query(sessionsRef, where('userId', '==', userId))

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const sessions: Session[] = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        userId: doc.data().userId,
        deviceName: doc.data().deviceName,
        deviceType: doc.data().deviceType,
        ipAddress: doc.data().ipAddress,
        userAgent: doc.data().userAgent,
        location: doc.data().location,
        isActive: doc.data().isActive,
        lastActivity: doc.data().lastActivity.toDate(),
        createdAt: doc.data().createdAt.toDate(),
        updatedAt: doc.data().updatedAt.toDate(),
      }))
      callback(sessions)
    })

    return unsubscribe
  } catch (error) {
    console.error('Error listening to user sessions changes:', error)
    return () => {}
  }
}
