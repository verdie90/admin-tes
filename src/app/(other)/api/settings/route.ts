import { NextRequest, NextResponse } from 'next/server'
import {
  getApplicationSettings,
  updateApplicationSettings,
  resetApplicationSettings,
  getSettingsByType,
} from '@/lib/firestore/settingsService'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')
    const type = searchParams.get('type')

    if (action === 'getByType' && type) {
      const response = await getSettingsByType(type)
      return NextResponse.json(response)
    }

    // Default: get application settings
    const response = await getApplicationSettings()
    return NextResponse.json(response)
  } catch (error) {
    console.error('Settings API error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, ...settings } = body

    if (action === 'reset') {
      const response = await resetApplicationSettings()
      return NextResponse.json(response)
    }

    if (action === 'update') {
      const response = await updateApplicationSettings(settings)
      return NextResponse.json(response)
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Invalid action',
      },
      { status: 400 }
    )
  } catch (error) {
    console.error('Settings API error:', error)
    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
