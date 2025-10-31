'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { Session } from '@/lib/firestore/sessionService'
import { useRouter } from 'next/navigation'

interface SessionContextType {
  currentSession: Session | null
  sessionId: string | null
  userId: string | null
  loading: boolean
  setCurrentSession: (session: Session | null) => void
  setSessionId: (id: string | null) => void
  setUserId: (id: string | null) => void
  logout: () => void
}

const SessionContext = createContext<SessionContextType | undefined>(undefined)

export const SessionProvider = ({ children }: { children: ReactNode }) => {
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  // Initialize from storage
  useEffect(() => {
    try {
      const storedSessionId = localStorage.getItem('sessionId') || sessionStorage.getItem('sessionId')
      const storedUserId = localStorage.getItem('userId') || sessionStorage.getItem('userId')

      if (storedSessionId) setSessionId(storedSessionId)
      if (storedUserId) setUserId(storedUserId)
    } catch (err) {
      console.error('Error reading from storage:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = () => {
    try {
      setCurrentSession(null)
      setSessionId(null)
      setUserId(null)
      localStorage.removeItem('sessionId')
      localStorage.removeItem('userId')
      localStorage.removeItem('user')
      sessionStorage.removeItem('sessionId')
      sessionStorage.removeItem('userId')
      sessionStorage.removeItem('user')
      router.push('/auth/login')
    } catch (err) {
      console.error('Error during logout:', err)
    }
  }

  return (
    <SessionContext.Provider
      value={{
        currentSession,
        sessionId,
        userId,
        loading,
        setCurrentSession,
        setSessionId,
        setUserId,
        logout,
      }}>
      {children}
    </SessionContext.Provider>
  )
}

export const useSessionContext = () => {
  const context = useContext(SessionContext)
  if (!context) {
    throw new Error('useSessionContext must be used within SessionProvider')
  }
  return context
}
