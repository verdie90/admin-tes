import { createSession, Session } from '@/lib/firestore/sessionService'

/**
 * Get client IP address
 */
export function getClientIP(): string {
  // Fallback untuk local/development
  return 'Unknown'
}

/**
 * Get user agent string
 */
export function getUserAgent(): string {
  if (typeof window === 'undefined') {
    return 'Unknown'
  }
  return navigator.userAgent || 'Unknown'
}

/**
 * Get geolocation based on IP (simplified)
 */
export async function getLocationFromIP(): Promise<string> {
  try {
    const response = await fetch('https://ipapi.co/json/')
    const data = await response.json()
    return `${data.city}, ${data.country_name}`
  } catch {
    return 'Unknown'
  }
}

/**
 * Get current user ID from auth storage
 */
export function getCurrentUserId(): string | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    const authUser = sessionStorage.getItem('auth_user')
    if (authUser) {
      const userData = JSON.parse(authUser)
      return userData.id || userData.userId || null
    }
  } catch (err) {
    console.warn('Could not get current user ID:', err)
  }
  return null
}

/**
 * Initialize a new session for user
 */
export async function initializeSession(userId?: string): Promise<Session | null> {
  try {
    // If userId not provided, try to get from auth storage
    let currentUserId = userId || getCurrentUserId()
    
    if (!currentUserId) {
      throw new Error('User ID not found. Please ensure user is logged in.')
    }

    const userAgent = getUserAgent()
    let location = 'Unknown'

    // Try to get location (optional)
    try {
      location = await getLocationFromIP()
    } catch (err) {
      console.warn('Could not get location:', err)
    }

    // For browser, we'll use the server to get IP
    // This is a simplified approach - in production you might want to send IP from server
    const response = await fetch('/api/session/init', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: currentUserId,
        userAgent,
        location,
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to initialize session')
    }

    const data = await response.json()
    
    // Store session ID for later use
    if (data.session?.id) {
      storeSessionId(data.session.id)
    }
    
    return data.session
  } catch (err) {
    console.error('Error initializing session:', err)
    return null
  }
}

/**
 * Delete session from Firestore
 */
export async function deleteSession(sessionId?: string): Promise<boolean> {
  try {
    const currentSessionId = sessionId || getStoredSessionId()
    
    if (!currentSessionId) {
      console.warn('No session ID found to delete')
      return false
    }

    const response = await fetch('/api/session/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: currentSessionId,
      }),
    })

    if (!response.ok) {
      throw new Error('Failed to delete session')
    }

    // Clear session ID from storage after successful deletion
    clearSessionId()
    return true
  } catch (err) {
    console.error('Error deleting session:', err)
    return false
  }
}

/**
 * Store session ID in storage
 */
export function storeSessionId(sessionId: string): void {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem('sessionId', sessionId)
      localStorage.setItem('sessionId', sessionId)
    } catch (err) {
      console.warn('Could not store session ID:', err)
    }
  }
}

/**
 * Get stored session ID
 */
export function getStoredSessionId(): string | null {
  if (typeof window !== 'undefined') {
    try {
      return sessionStorage.getItem('sessionId') || localStorage.getItem('sessionId')
    } catch (err) {
      console.warn('Could not retrieve session ID:', err)
      return null
    }
  }
  return null
}

/**
 * Clear session ID from storage
 */
export function clearSessionId(): void {
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem('sessionId')
      localStorage.removeItem('sessionId')
    } catch (err) {
      console.warn('Could not clear session ID:', err)
    }
  }
}
