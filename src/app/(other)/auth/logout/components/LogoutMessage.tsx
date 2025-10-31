'use client'

import { useSearchParams } from 'next/navigation'
import { Alert } from 'react-bootstrap'
import { useMemo } from 'react'

const LogoutMessage = () => {
  const searchParams = useSearchParams()
  const message = searchParams.get('message')

  const messageData = useMemo(() => {
    const messageParam = message
    
    if (!messageParam) {
      return {
        title: 'You are Logged Out',
        message: 'You have been successfully logged out of your account. To continue using our services, please log in again with your credentials.',
        variant: 'success' as const,
      }
    }

    // Determine message type based on content
    if (messageParam.toLowerCase().includes('terminated')) {
      return {
        title: 'Session Terminated',
        message: messageParam,
        variant: 'warning' as const,
      }
    }

    if (messageParam.toLowerCase().includes('timeout') || messageParam.toLowerCase().includes('inactive')) {
      return {
        title: 'Session Expired',
        message: messageParam,
        variant: 'info' as const,
      }
    }

    if (messageParam.toLowerCase().includes('error') || messageParam.toLowerCase().includes('failed')) {
      return {
        title: 'Logout Error',
        message: messageParam,
        variant: 'danger' as const,
      }
    }

    return {
      title: 'You are Logged Out',
      message: messageParam,
      variant: 'success' as const,
    }
  }, [message])

  return (
    <>
      <h4 className="fw-semibold mb-2 fs-18">{messageData.title}</h4>
      <div className="mb-3 text-start">
        <div className={`bg-${messageData.variant}-subtle p-3 rounded fst-italic fw-medium mb-0`} role="alert">
          <p className={`mb-0 text-${messageData.variant}`}>
            {messageData.message}
          </p>
        </div>
      </div>
    </>
  )
}

export default LogoutMessage
