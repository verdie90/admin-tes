'use client'
import logoDark from '@/assets/images/logo-dark.png'
import logo from '@/assets/images/logo.png'
import { currentYear } from '@/context/constants'
import Image from 'next/image'
import Link from 'next/link'
import { Card, Col, Row, Alert, Spinner } from 'react-bootstrap'
import TextFormInput from '@/components/form/TextFormInput'
import { useAuth } from '@/lib/context/useAuthContext'
import { useSessionContext } from '@/context/useSessionContext'
import { initializeSession } from '@/utils/sessionManager'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'

interface LoginFormData {
  email: string
  password: string
}

const Login = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login, loading: authLoading, user } = useAuth()
  const { setSessionId, setUserId } = useSessionContext()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Check if user just registered
  useEffect(() => {
    if (searchParams.get('registered') === 'true') {
      setSuccess('Registration successful! Please log in with your credentials.')
    }
  }, [searchParams])

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (user && !loading && !authLoading) {
      router.push('/dashboard')
    }
  }, [user, loading, authLoading, router])

  const loginSchema = yup.object({
    email: yup.string().email('Invalid email format').required('Email is required'),
    password: yup.string().required('Password is required'),
  })

  const { control, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: yupResolver(loginSchema),
    mode: 'onBlur',
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const onSubmit = async (data: LoginFormData) => {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      await login(data.email, data.password)
      
      // Initialize session after successful login
      const session = await initializeSession()
      
      if (session?.id) {
        setSessionId(session.id || '')
        setUserId(session.userId || '')
      }
      
      // Get redirect URL from query params or default to dashboard
      const redirectTo = searchParams.get('redirectTo') || '/dashboard'
      
      // Use setTimeout to ensure auth state is updated before redirect
      setTimeout(() => {
        router.push(redirectTo)
      }, 100)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-bg d-flex min-vh-100 justify-content-center align-items-center">
      <Row className="g-0 justify-content-center w-100 m-xxl-5 px-xxl-4 m-3">
        <Col xl={3} lg={4} md={6}>
          <Card className="overflow-hidden text-center rounded-4 p-xxl-4 p-3 mb-0">
            <Link href="/" className="auth-brand mb-4">
              <Image src={logoDark} alt="dark logo" height={26} className="logo-dark" />
              <Image src={logo} alt="logo light" height={26} className="logo-light" />
            </Link>
            <h4 className="fw-semibold mb-2 fs-18">Log in to your account</h4>
            <p className="text-muted mb-4">Enter your email address and password to access admin panel.</p>

            {error && (
              <Alert variant="danger" dismissible onClose={() => setError('')}>
                {error}
              </Alert>
            )}

            {success && (
              <Alert variant="success" dismissible onClose={() => setSuccess('')}>
                {success}
              </Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="text-start mb-3">
              <div className="mb-3">
                <TextFormInput
                  control={control}
                  name="email"
                  placeholder="Enter your email"
                  className="bg-light bg-opacity-50 border-light py-2"
                  label="Email"
                  type="email"
                />
                {errors.email && <small className="text-danger d-block mt-1">{errors.email.message}</small>}
              </div>

              <div className="mb-3">
                <TextFormInput
                  control={control}
                  name="password"
                  placeholder="Enter your password"
                  className="bg-light bg-opacity-50 border-light py-2"
                  label="Password"
                  type="password"
                />
                {errors.password && <small className="text-danger d-block mt-1">{errors.password.message}</small>}
              </div>

              <div className="d-flex justify-content-between mb-3">
                <div className="form-check">
                  <input type="checkbox" className="form-check-input" id="checkbox-signin" />
                  <label className="form-check-label" htmlFor="checkbox-signin">
                    Remember me
                  </label>
                </div>
                <Link href="/auth/recover-password" className="text-muted border-bottom border-dashed">
                  Forget Password ?
                </Link>
              </div>

              <div className="d-grid">
                <button 
                  disabled={loading || authLoading} 
                  className="btn btn-primary fw-semibold" 
                  type="submit"
                >
                  {loading || authLoading ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      Logging in...
                    </>
                  ) : (
                    'Login'
                  )}
                </button>
              </div>
            </form>

            <p className="text-muted fs-14 mb-0">
              Don't have an account?
              <Link href="/auth/register" className="fw-semibold text-danger ms-1">
                Sign Up !
              </Link>
            </p>
          </Card>
          <p className="mt-4 text-center mb-0">
            {currentYear} © Abstack Admin - By <span className="fw-bold text-decoration-underline text-uppercase text-reset fs-12">Tespro Team</span>
          </p>
        </Col>
      </Row>
    </div>
  )
}

export default Login
