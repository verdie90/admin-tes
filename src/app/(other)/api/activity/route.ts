import { NextRequest, NextResponse } from 'next/server'
import {
  getActivities,
  getActivityStats,
  getUserActivities,
  getUserLoginHistory,
  getResourceHistory,
  getFailedActivities,
  searchActivities,
  logActivity,
  exportActivitiesToCSV,
  cleanupOldActivities,
  getActivityHeatmap,
  ActivityLog,
} from '@/lib/firestore/activityService'

/**
 * GET handler for activity endpoints
 * Query params:
 * - action: 'get' | 'stats' | 'user-activities' | 'login-history' | 'resource-history' | 'failed' | 'search' | 'heatmap'
 * - userId: string (for user-activities, login-history)
 * - resource: string (for resource-history)
 * - resourceId: string (for resource-history)
 * - query: string (for search)
 * - days: number (for stats, heatmap, failed)
 * - limit: number (default: 50)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const action = searchParams.get('action') || 'get'
    const userId = searchParams.get('userId') || ''
    const resource = searchParams.get('resource') || ''
    const resourceId = searchParams.get('resourceId') || ''
    const query = searchParams.get('query') || ''
    const days = parseInt(searchParams.get('days') || '30')
    const limit = parseInt(searchParams.get('limit') || '50')

    let result: any

    switch (action) {
      case 'stats':
        result = await getActivityStats(days)
        break

      case 'user-activities':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        result = await getUserActivities(userId, limit)
        break

      case 'login-history':
        if (!userId) {
          return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
        }
        result = await getUserLoginHistory(userId, limit)
        break

      case 'resource-history':
        if (!resource || !resourceId) {
          return NextResponse.json({ success: false, error: 'resource and resourceId required' }, { status: 400 })
        }
        result = await getResourceHistory(resource as any, resourceId, limit)
        break

      case 'failed':
        result = await getFailedActivities(days, limit)
        break

      case 'search':
        if (!query) {
          return NextResponse.json({ success: false, error: 'query required' }, { status: 400 })
        }
        result = await searchActivities(query, limit)
        break

      case 'heatmap':
        result = await getActivityHeatmap(days)
        break

      default: // 'get'
        const { activities, totalCount } = await getActivities(limit)
        result = { activities, totalCount }
    }

    return NextResponse.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Activity API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process activity request',
      },
      { status: 500 }
    )
  }
}

/**
 * POST handler for activity management
 * Body actions:
 * - 'log': Log a new activity
 * - 'export': Export activities to CSV
 * - 'cleanup': Cleanup old activities
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, activity, filters, days } = body

    let result: any

    switch (action) {
      case 'log':
        if (!activity) {
          return NextResponse.json({ success: false, error: 'activity object required' }, { status: 400 })
        }
        result = await logActivity(activity as Omit<ActivityLog, 'id' | 'createdAt' | 'timestamp'>)
        break

      case 'export':
        result = await exportActivitiesToCSV(filters)
        break

      case 'cleanup':
        result = await cleanupOldActivities(days || 90)
        break

      default:
        return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('Activity API error:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to process activity request',
      },
      { status: 500 }
    )
  }
}
