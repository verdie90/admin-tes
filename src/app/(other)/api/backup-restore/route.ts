import { NextRequest, NextResponse } from 'next/server'
import {
  createBackup,
  restoreFromBackup,
  getAllBackups,
  getBackupById,
  deleteBackup,
  getStorageInfo,
  getExpiredBackups,
  getBackupSchedule,
  updateBackupSchedule,
  executeScheduledBackup,
  getRestoreHistory,
  getRestoreProgress,
  exportBackupMetadata,
  verifyBackupIntegrity,
} from '@/lib/firestore/backupRestoreService'

/**
 * GET /api/backup-restore
 * Query parameters:
 * - action: 'list' | 'get' | 'storage' | 'expired' | 'schedule' | 'restore-history' | 'restore-progress' | 'verify'
 * - backupId?: string
 * - limit?: number
 * - retentionDays?: number
 * - restoreId?: string
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action')

    switch (action) {
      case 'list': {
        const limit = parseInt(searchParams.get('limit') || '50')
        const backups = await getAllBackups(limit)
        return NextResponse.json({ success: true, data: backups })
      }

      case 'get': {
        const backupId = searchParams.get('backupId')
        if (!backupId) {
          return NextResponse.json(
            { success: false, error: 'backupId is required' },
            { status: 400 }
          )
        }
        const backup = await getBackupById(backupId)
        return NextResponse.json({
          success: true,
          data: backup,
        })
      }

      case 'storage': {
        const storageInfo = await getStorageInfo()
        return NextResponse.json({ success: true, data: storageInfo })
      }

      case 'expired': {
        const retentionDays = parseInt(searchParams.get('retentionDays') || '30')
        const expiredBackups = await getExpiredBackups(retentionDays)
        return NextResponse.json({ success: true, data: expiredBackups })
      }

      case 'schedule': {
        const schedule = await getBackupSchedule()
        return NextResponse.json({ success: true, data: schedule })
      }

      case 'restore-history': {
        const limit = parseInt(searchParams.get('limit') || '50')
        const history = await getRestoreHistory(limit)
        return NextResponse.json({ success: true, data: history })
      }

      case 'restore-progress': {
        const restoreId = searchParams.get('restoreId')
        if (!restoreId) {
          return NextResponse.json(
            { success: false, error: 'restoreId is required' },
            { status: 400 }
          )
        }
        const progress = await getRestoreProgress(restoreId)
        return NextResponse.json({ success: true, data: progress })
      }

      case 'verify': {
        const backupId = searchParams.get('backupId')
        if (!backupId) {
          return NextResponse.json(
            { success: false, error: 'backupId is required' },
            { status: 400 }
          )
        }
        const integrity = await verifyBackupIntegrity(backupId)
        return NextResponse.json({ success: true, data: integrity })
      }

      case 'export': {
        const backupId = searchParams.get('backupId')
        if (!backupId) {
          return NextResponse.json(
            { success: false, error: 'backupId is required' },
            { status: 400 }
          )
        }
        const metadata = await exportBackupMetadata(backupId)
        return NextResponse.json({ success: true, data: metadata })
      }

      default:
        return NextResponse.json(
          { success: false, error: 'Invalid action' },
          { status: 400 }
        )
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    )
  }
}

/**
 * POST /api/backup-restore
 * Body:
 * {
 *   action: 'create' | 'restore' | 'schedule' | 'delete' | 'execute-scheduled'
 *   ...
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { action } = body

    switch (action) {
      case 'create': {
        const { backupName, userId, description, includeFiles, includeLogs, compressed } = body
        if (!backupName || !userId) {
          return NextResponse.json(
            { success: false, error: 'backupName and userId are required' },
            { status: 400 }
          )
        }

        const backup = await createBackup(backupName, userId, {
          description,
          includeFiles,
          includeLogs,
          compressed,
        })

        return NextResponse.json({ success: true, data: backup })
      }

      case 'restore': {
        const { backupId, userId, collectionsToRestore, mergeMode } = body
        if (!backupId || !userId) {
          return NextResponse.json(
            { success: false, error: 'backupId and userId are required' },
            { status: 400 }
          )
        }

        const progress = await restoreFromBackup(backupId, userId, {
          collectionsToRestore,
          mergeMode,
        })

        return NextResponse.json({ success: true, data: progress })
      }

      case 'delete': {
        const { backupId } = body
        if (!backupId) {
          return NextResponse.json(
            { success: false, error: 'backupId is required' },
            { status: 400 }
          )
        }

        await deleteBackup(backupId)
        return NextResponse.json({
          success: true,
          message: 'Backup deleted successfully',
        })
      }

      case 'schedule': {
        const { userId, frequency, time, retentionDays, retentionCount, enabled } = body
        if (!userId) {
          return NextResponse.json(
            { success: false, error: 'userId is required' },
            { status: 400 }
          )
        }

        const schedule = await updateBackupSchedule(
          {
            enabled: enabled ?? true,
            frequency: frequency || 'daily',
            time: time || '02:00',
            retentionDays: retentionDays || 30,
            retentionCount: retentionCount || 10,
          },
          userId
        )

        return NextResponse.json({ success: true, data: schedule })
      }

      case 'execute-scheduled': {
        const backup = await executeScheduledBackup()
        return NextResponse.json({
          success: true,
          data: backup,
          message: backup ? 'Scheduled backup executed' : 'No backup needed at this time',
        })
      }

      default:
        return NextResponse.json(
          { success: false, error: 'Invalid action' },
          { status: 400 }
        )
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    )
  }
}
