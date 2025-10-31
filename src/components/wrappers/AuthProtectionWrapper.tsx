'use client'
import type { ChildrenType } from '@/types/component-props'
import { useAuth } from '@/lib/context/useAuthContext'
import { usePathname, useRouter } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import FallbackLoading from '../FallbackLoading'

const AuthProtectionWrapper = ({ children }: ChildrenType) => {
  const { user, loading } = useAuth()
  const { push } = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!loading && !user) {
      push(`/auth/login?redirectTo=${pathname}`)
    }
  }, [user, loading, push, pathname])

  if (loading) {
    return <FallbackLoading />
  }

  if (!user) {
    return <FallbackLoading />
  }

  return <Suspense fallback={<FallbackLoading />}>{children}</Suspense>
}

export default AuthProtectionWrapper
