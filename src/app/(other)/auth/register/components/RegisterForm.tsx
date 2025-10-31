'use client'
import React, { useState } from 'react'
import TextFormInput from '@/components/form/TextFormInput'
import { yupResolver } from '@hookform/resolvers/yup'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { Alert, Spinner } from 'react-bootstrap'
import * as yup from 'yup'

const RegisterForm = () => {
  const router = useRouter()
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const registerSchema = yup.object({
    name: yup.string().required('Please enter your Name').min(2, 'Name must be at least 2 characters'),
    email: yup.string().email('Invalid email format').required('Please enter your email'),
    password: yup.string()
      .min(8, 'Password must be at least 8 characters')
      .matches(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .matches(/[0-9]/, 'Password must contain at least one number')
      .required('Please enter your Password'),
    confirmPassword: yup
      .string()
      .oneOf([yup.ref('password')], 'Passwords must match')
      .required('Please confirm your password'),
  })

  const { handleSubmit, control, formState: { errors } } = useForm({
    resolver: yupResolver(registerSchema),
    mode: 'onBlur',
  })

  const onSubmit = async (data: {
    name: string
    email: string
    password: string
    confirmPassword: string
  }) => {
    try {
      setLoading(true)
      setError('')
      setSuccess('')

      // Call the register API endpoint with Firebase integration
      const result = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          username: data.name.toLowerCase().replace(/\s+/g, '.'),
          firstName: data.name.split(' ')[0],
          lastName: data.name.split(' ').slice(1).join(' ') || '',
          email: data.email,
          password: data.password,
          role: 'USER', // Default role for new users
        }),
      })

      const response = await result.json()

      if (!result.ok) {
        setError(response.message || 'Registration failed. Please try again.')
        return
      }

      // Success handling
      setSuccess('Account created successfully! Redirecting to login...')

      // Small delay to show success message
      setTimeout(() => {
        router.push('/auth/login?registered=true')
      }, 1500)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An error occurred during registration'
      setError(errorMessage)
      console.error('Registration error:', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}
      <form className="text-start mb-3" onSubmit={handleSubmit(onSubmit)}>
        <div className="mb-2">
          <TextFormInput
            control={control}
            type="text"
            id="example-name"
            name="name"
            className="form-control"
            placeholder="Enter your full name"
          />
          {errors.name && <small className="text-danger d-block mt-1">{errors.name.message}</small>}
        </div>
        <div className="mb-2">
          <TextFormInput
            control={control}
            type="email"
            id="example-email"
            name="email"
            className="form-control"
            placeholder="Enter your email address"
          />
          {errors.email && <small className="text-danger d-block mt-1">{errors.email.message}</small>}
        </div>
        <div className="mb-2">
          <TextFormInput
            control={control}
            type="password"
            id="password"
            name="password"
            className="form-control"
            placeholder="Enter your password (min 8 characters)"
          />
          {errors.password && <small className="text-danger d-block mt-1">{errors.password.message}</small>}
        </div>
        <div className="mb-3">
          <TextFormInput
            control={control}
            type="password"
            id="confirmPassword"
            name="confirmPassword"
            className="form-control"
            placeholder="Confirm your password"
          />
          {errors.confirmPassword && (
            <small className="text-danger d-block mt-1">{errors.confirmPassword.message}</small>
          )}
        </div>
        <div className="d-flex justify-content-between mb-3">
          <div className="form-check">
            <input type="checkbox" className="form-check-input" id="checkbox-signin" required />
            <label className="form-check-label" htmlFor="checkbox-signin">
              I agree to all
              <Link href="" className="link-dark text-decoration-underline">
                Terms &amp; Condition
              </Link>
            </label>
          </div>
        </div>
        <div className="d-grid">
          <button className="btn btn-primary fw-semibold" type="submit" disabled={loading}>
            {loading ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Creating Account...
              </>
            ) : (
              'Sign Up'
            )}
          </button>
        </div>
      </form>
    </>
  )
}

export default RegisterForm
