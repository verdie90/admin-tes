import { useEffect, useState, useCallback } from 'react'
import { getApplicationSettings, ApplicationSettings } from '@/lib/firestore/settingsService'

export interface UseApplicationSettingsReturn {
  settings: ApplicationSettings | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

/**
 * Hook untuk fetch dan manage application settings dari Firestore
 */
export const useApplicationSettings = (): UseApplicationSettingsReturn => {
  const [settings, setSettings] = useState<ApplicationSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await getApplicationSettings()

      if (response.success) {
        setSettings(response.data as ApplicationSettings)
      } else {
        setError(response.error || 'Failed to fetch settings')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errorMsg)
      console.error('Error fetching application settings:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  return {
    settings,
    loading,
    error,
    refetch: fetchSettings,
  }
}
