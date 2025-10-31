'use client'
import { NotificationProvider } from '@/context/useNotificationContext'
import { AuthProvider } from '@/lib/context/useAuthContext'
import { SessionProvider } from '@/context/useSessionContext'
import ActivityTrackingWrapper from './ActivityTrackingWrapper'
import dynamic from 'next/dynamic'
import { ToastContainer } from 'react-toastify'
import { ChildrenType } from '../../types/component-props'

const LayoutProvider = dynamic(() => import('@/context/useLayoutContext').then((mod) => mod.LayoutProvider), {
  ssr: false,
})

const AppProvidersWrapper = ({ children }: ChildrenType) => {
  return (
    <>
      <SessionProvider>
        <AuthProvider>
          <ActivityTrackingWrapper>
            <LayoutProvider>
              <NotificationProvider>
                {children}
                <ToastContainer theme="colored" />
              </NotificationProvider>
            </LayoutProvider>
          </ActivityTrackingWrapper>
        </AuthProvider>
      </SessionProvider>
    </>
  )
}
export default AppProvidersWrapper
