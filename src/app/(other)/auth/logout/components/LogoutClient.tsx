'use client'

import { useEffect } from 'react'
import { deleteSession } from '@/utils/sessionManager'

/**
 * LogoutClient - Handle session cleanup on logout page
 * This runs in background to delete the session from Firestore
 */
const LogoutClient = () => {
  useEffect(() => {
    const handleLogout = async () => {
      try {
        // Delete session from Firestore
        await deleteSession()
      } catch (err) {
        console.error('Error during session cleanup:', err)
      }
    }

    // Run logout cleanup
    handleLogout()
  }, [])

  // This component doesn't render anything
  return null
}

export default LogoutClient
