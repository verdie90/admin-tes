import { createSession } from '@/lib/firestore/sessionService'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, userAgent, location } = body

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      )
    }

    // Get client IP from request headers
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      request.headers.get('x-real-ip') ||
      'Unknown'

    // Create session
    const response = await createSession(userId, ip, userAgent, location)

    if (!response.success) {
      return NextResponse.json(
        { error: response.error || 'Failed to create session' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      session: response.data,
    })
  } catch (error) {
    console.error('Error in session init API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
