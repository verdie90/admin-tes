import { useEffect, useState, useCallback, useRef } from 'react'
import {
  getUserSessions,
  terminateSession,
  terminateAllSessions,
  terminateOtherSessions,
  onSessionChange,
  onUserSessionsChange,
  Session,
} from '@/lib/firestore/sessionService'
import { useRouter } from 'next/navigation'

export interface UseSessionManagementReturn {
  sessions: Session[]
  currentSession: Session | null
  loading: boolean
  error: string | null
  terminateSessionFunc: (sessionId: string) => Promise<void>
  terminateAllSessionsFunc: () => Promise<void>
  terminateOtherSessionsFunc: () => Promise<void>
  refetch: () => Promise<void>
}

/**
 * Hook untuk manage sessions dengan auto-logout ketika session dihapus
 */
export const useSessionManagement = (userId: string | null, currentSessionId: string | null): UseSessionManagementReturn => {
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const unsubscribeRef = useRef<(() => void) | null>(null)
  const sessionChangeUnsubscribeRef = useRef<(() => void) | null>(null)

  // Fetch sessions
  const fetchSessions = useCallback(async () => {
    if (!userId) {
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)
      const response = await getUserSessions(userId)

      if (response.success && Array.isArray(response.data)) {
        setSessions(response.data)
        // Set current session
        if (currentSessionId) {
          const current = response.data.find((s) => s.id === currentSessionId)
          setCurrentSession(current || null)
        }
      } else {
        setError(response.error || 'Failed to fetch sessions')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errorMsg)
      console.error('Error fetching sessions:', err)
    } finally {
      setLoading(false)
    }
  }, [userId, currentSessionId])

  // Setup real-time listener for sessions
  useEffect(() => {
    if (!userId) return

    // Listen to all sessions changes
    unsubscribeRef.current = onUserSessionsChange(userId, (updatedSessions) => {
      setSessions(updatedSessions)
      if (currentSessionId) {
        const current = updatedSessions.find((s) => s.id === currentSessionId)
        setCurrentSession(current || null)

        // Jika session tidak ditemukan di database (telah dihapus), logout
        if (!current) {
          handleAutoLogout()
        }
      }
    })

    // Initial fetch
    fetchSessions()

    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current()
      }
    }
  }, [userId, currentSessionId, fetchSessions])

  // Setup listener for current session deletion
  useEffect(() => {
    if (!currentSessionId) return

    sessionChangeUnsubscribeRef.current = onSessionChange(currentSessionId, (session) => {
      if (session === null) {
        // Current session has been deleted
        handleAutoLogout()
      } else {
        setCurrentSession(session)
      }
    })

    return () => {
      if (sessionChangeUnsubscribeRef.current) {
        sessionChangeUnsubscribeRef.current()
      }
    }
  }, [currentSessionId])

  const handleAutoLogout = async () => {
    console.log('Session terminated by admin. Logging out...')
    // Clear local storage
    localStorage.removeItem('sessionId')
    localStorage.removeItem('userId')
    localStorage.removeItem('user')
    
    // Redirect to login with message
    router.push('/auth/login?message=Your session has been terminated')
  }

  const terminateSessionFunc = async (sessionId: string) => {
    try {
      const response = await terminateSession(sessionId)
      if (response.success) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      } else {
        setError(response.error || 'Failed to terminate session')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errorMsg)
      console.error('Error terminating session:', err)
    }
  }

  const terminateAllSessionsFunc = async () => {
    if (!userId) return

    try {
      const response = await terminateAllSessions(userId)
      if (response.success) {
        setSessions([])
        setCurrentSession(null)
        // Logout user
        handleAutoLogout()
      } else {
        setError(response.error || 'Failed to terminate all sessions')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errorMsg)
      console.error('Error terminating all sessions:', err)
    }
  }

  const terminateOtherSessionsFunc = async () => {
    if (!userId || !currentSessionId) return

    try {
      const response = await terminateOtherSessions(userId, currentSessionId)
      if (response.success) {
        // Keep only current session
        if (currentSession) {
          setSessions([currentSession])
        }
      } else {
        setError(response.error || 'Failed to terminate other sessions')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errorMsg)
      console.error('Error terminating other sessions:', err)
    }
  }

  return {
    sessions,
    currentSession,
    loading,
    error,
    terminateSessionFunc,
    terminateAllSessionsFunc,
    terminateOtherSessionsFunc,
    refetch: fetchSessions,
  }
}
