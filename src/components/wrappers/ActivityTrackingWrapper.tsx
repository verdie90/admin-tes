'use client'

import { useActivityTracking } from '@/hooks/useActivityTracking'
import { ReactNode } from 'react'

/**
 * Wrapper component untuk activity tracking
 * Hanya aktif jika user sudah login
 */
const ActivityTrackingWrapper = ({ children }: { children: ReactNode }) => {
  // This hook runs automatically when wrapped
  useActivityTracking()

  return <>{children}</>
}

export default ActivityTrackingWrapper
