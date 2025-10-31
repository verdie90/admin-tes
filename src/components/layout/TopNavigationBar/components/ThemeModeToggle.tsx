'use client'
import { useLayoutContext } from '@/context/useLayoutContext'
import { useApplicationSettings } from '@/hooks/useApplicationSettings'
import { Moon, Sun } from 'lucide-react'

const ThemeModeToggle = () => {
  const { theme, changeTheme } = useLayoutContext()
  const { settings } = useApplicationSettings()
  const isDark = theme === 'dark'
  const appTheme = settings?.theme || 'light'

  return (
    <div className="topbar-item d-none d-sm-flex">
      <button
        onClick={() => changeTheme(isDark ? 'light' : 'dark')}
        className="topbar-link"
        id="light-dark-mode"
        type="button"
        title={`Current theme: ${appTheme} (Display: ${isDark ? 'dark' : 'light'})`}>
        {isDark ? <Sun className="dark-mode-icon fs-22" /> : <Moon className="light-mode-icon fs-22" />}
      </button>
    </div>
  )
}

export default ThemeModeToggle
