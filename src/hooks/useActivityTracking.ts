'use client'

import { useEffect, useRef, useCallback } from 'react'
import { getStoredSessionId } from '@/utils/sessionManager'

const ACTIVITY_UPDATE_INTERVAL = 60000 // Update activity every 60 seconds
const INACTIVITY_TIMEOUT = 15 * 60 * 1000 // 15 minutes

/**
 * Hook untuk track user activity dan auto-logout setelah inactivity
 */
export const useActivityTracking = () => {
  const activityTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const updateActivityTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastActivityRef = useRef<number>(Date.now())

  // Update session activity pada Firestore
  const updateActivity = useCallback(async () => {
    try {
      const sessionId = getStoredSessionId()
      if (!sessionId) return

      await fetch('/api/session/activity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sessionId }),
      })
    } catch (err) {
      console.warn('Failed to update activity:', err)
    }
  }, [])

  // Reset inactivity timeout
  const resetInactivityTimeout = useCallback(() => {
    lastActivityRef.current = Date.now()

    // Clear existing timeout
    if (activityTimeoutRef.current) {
      clearTimeout(activityTimeoutRef.current)
    }

    // Set new timeout for auto-logout
    activityTimeoutRef.current = setTimeout(() => {
      // User inactive for too long
      console.log('User inactive for too long. Auto-logout triggered.')
      // This will be handled by session auto-logout listener
      // Just log for now
    }, INACTIVITY_TIMEOUT)

    // Schedule activity update
    if (updateActivityTimeoutRef.current) {
      clearTimeout(updateActivityTimeoutRef.current)
    }

    updateActivityTimeoutRef.current = setTimeout(() => {
      updateActivity()
    }, ACTIVITY_UPDATE_INTERVAL)
  }, [updateActivity])

  // Listen for user activity events
  useEffect(() => {
    // Initial reset
    resetInactivityTimeout()

    // Activity events to track
    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click']

    const handleActivity = () => {
      resetInactivityTimeout()
    }

    // Add event listeners
    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true })
    })

    return () => {
      // Cleanup timeouts
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current)
      }
      if (updateActivityTimeoutRef.current) {
        clearTimeout(updateActivityTimeoutRef.current)
      }

      // Remove event listeners
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity)
      })
    }
  }, [resetInactivityTimeout])
}
