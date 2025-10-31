'use client'

import logoDark from '@/assets/images/logo-dark.png'
import logoSm from '@/assets/images/logo-sm.png'
import logo from '@/assets/images/logo.png'
import Image from 'next/image'
import Link from 'next/link'
import { useApplicationSettings } from '@/hooks/useApplicationSettings'

const LogoBox = ({ showAppName = false }: { showAppName?: boolean } = {}) => {
  const { settings } = useApplicationSettings()

  return (
    <Link href="/" className="logo" title={settings?.appName || 'Logo'}>
      <span className="logo-light">
        <span className="logo-lg">
          <Image width={132} height={22} src={logo} alt="logo" />
          {showAppName && settings?.appName && (
            <span className="ms-2 d-none d-sm-inline-block" style={{ fontSize: '0.875rem', verticalAlign: 'middle' }}>
              {settings.appName}
            </span>
          )}
        </span>
        <span className="logo-sm">
          <Image width={29} height={28} src={logoSm} alt="small logo" />
        </span>
      </span>
      <span className="logo-dark">
        <span className="logo-lg">
          <Image width={132} height={22} src={logoDark} alt="dark logo" />
          {showAppName && settings?.appName && (
            <span className="ms-2 d-none d-sm-inline-block" style={{ fontSize: '0.875rem', verticalAlign: 'middle' }}>
              {settings.appName}
            </span>
          )}
        </span>
        <span className="logo-sm">
          <Image width={29} height={28} src={logoSm} alt="small logo" />
        </span>
      </span>
    </Link>
  )
}

export default LogoBox
