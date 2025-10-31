import { NextRequest, NextResponse } from 'next/server'

/**
 * DEPRECATED: This file is deprecated.
 * All user API routes have been consolidated to /api/users/route.ts
 * 
 * This file exists only for backwards compatibility and should be removed.
 * Please use the main API route at src/app/api/users/route.ts
 */

export async function GET(request: NextRequest) {
  return NextResponse.json(
    {
      success: false,
      message: 'Deprecated API',
      error: 'This endpoint has been moved. Please use /api/users instead.',
    },
    { status: 410 }
  )
}

export async function POST(request: NextRequest) {
  return NextResponse.json(
    {
      success: false,
      message: 'Deprecated API',
      error: 'This endpoint has been moved. Please use /api/users instead.',
    },
    { status: 410 }
  )
}
