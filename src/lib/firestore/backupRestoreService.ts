import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  writeBatch,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'

/**
 * Backup & Restore Service
 * Handles database backups, restores, and scheduling with Firestore integration
 */

// ==================== Types ====================

export interface BackupMetadata {
  id: string
  name: string
  description?: string
  createdAt: Date
  createdBy: string
  size: number
  status: 'pending' | 'in-progress' | 'completed' | 'failed'
  type: 'manual' | 'scheduled'
  includeFiles: boolean
  includeLogs: boolean
  compressed: boolean
  error?: string
  collections: BackupCollectionInfo[]
  duration: number
}

export interface BackupCollectionInfo {
  name: string
  documentCount: number
  size: number
}

export interface BackupSchedule {
  id: string
  enabled: boolean
  frequency: 'daily' | 'weekly' | 'monthly'
  time: string
  dayOfWeek?: number
  dayOfMonth?: number
  retentionDays: number
  retentionCount: number
  lastRunAt?: Date
  nextRunAt?: Date
  createdAt: Date
  updatedAt: Date
}

export interface StorageInfo {
  totalSize: number
  usedSize: number
  availableSize: number
  backupCount: number
  oldestBackup?: Date
  newestBackup?: Date
}

export interface RestoreProgress {
  backupId: string
  status: 'pending' | 'in-progress' | 'completed' | 'failed'
  collectionsProcessed: number
  totalCollections: number
  currentCollection: string
  documentsProcessed: number
  totalDocuments: number
  startedAt: Date
  completedAt?: Date
  error?: string
}

// ==================== Backup Operations ====================

/**
 * Create a full database backup
 */
export const createBackup = async (
  backupName: string,
  userId: string,
  options: {
    description?: string
    includeFiles?: boolean
    includeLogs?: boolean
    compressed?: boolean
  } = {}
): Promise<BackupMetadata> => {
  const backupId = `backup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  const startTime = Date.now()

  try {
    const backupDoc: BackupMetadata = {
      id: backupId,
      name: backupName,
      description: options.description,
      createdAt: new Date(),
      createdBy: userId,
      size: 0,
      status: 'in-progress',
      type: 'manual',
      includeFiles: options.includeFiles ?? true,
      includeLogs: options.includeLogs ?? false,
      compressed: options.compressed ?? true,
      collections: [],
      duration: 0,
    }

    // Save backup metadata
    await setDoc(doc(db, 'backups', backupId), {
      ...backupDoc,
      createdAt: Timestamp.fromDate(backupDoc.createdAt),
    })

    // Collections to backup
    const collectionsToBackup = [
      'users',
      'activities',
      'passwordResets',
      'auditLogs',
      'settings',
      'notifications',
      'roles',
      'permissions',
    ]

    const collectionInfos: BackupCollectionInfo[] = []
    let totalSize = 0

    // Backup each collection
    for (const collectionName of collectionsToBackup) {
      try {
        const collectionData = await backupCollection(collectionName, backupId)
        collectionInfos.push(collectionData)
        totalSize += collectionData.size
      } catch (error) {
        console.error(`Error backing up collection ${collectionName}:`, error)
      }
    }

    // Update backup metadata with completion
    const duration = Date.now() - startTime
    await updateDoc(doc(db, 'backups', backupId), {
      status: 'completed',
      collections: collectionInfos,
      size: totalSize,
      duration,
    })

    return {
      ...backupDoc,
      collections: collectionInfos,
      size: totalSize,
      duration,
      status: 'completed',
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

    // Update backup with error status
    await updateDoc(doc(db, 'backups', backupId), {
      status: 'failed',
      error: errorMessage,
      duration: Date.now() - startTime,
    })

    throw new Error(`Backup failed: ${errorMessage}`)
  }
}

/**
 * Backup a single collection
 */
const backupCollection = async (
  collectionName: string,
  backupId: string
): Promise<BackupCollectionInfo> => {
  const backupCollRef = doc(
    db,
    'backups',
    backupId,
    'collections',
    collectionName
  )

  const snapshot = await getDocs(collection(db, collectionName))
  const documents = snapshot.docs.map((docSnap: QueryDocumentSnapshot<DocumentData>) => ({
    id: docSnap.id,
    data: docSnap.data(),
  }))

  // Calculate size (rough estimate in bytes)
  const size = JSON.stringify(documents).length

  // Save collection backup
  await setDoc(backupCollRef, {
    name: collectionName,
    documentCount: documents.length,
    size,
    documents,
    backupAt: Timestamp.now(),
  })

  return {
    name: collectionName,
    documentCount: documents.length,
    size,
  }
}

// ==================== Restore Operations ====================

/**
 * Restore database from backup
 */
export const restoreFromBackup = async (
  backupId: string,
  userId: string,
  options: {
    collectionsToRestore?: string[]
    mergeMode?: boolean
  } = {}
): Promise<RestoreProgress> => {
  const startTime = Date.now()
  const restoreId = `restore_${Date.now()}`

  try {
    // Get backup metadata
    const backupSnap = await getDoc(doc(db, 'backups', backupId))
    if (!backupSnap.exists()) {
      throw new Error('Backup not found')
    }

    const backup = backupSnap.data() as BackupMetadata
    const collections = backup.collections.map((c) => c.name)
    const collectionsToProcess = options.collectionsToRestore || collections
    const mergeMode = options.mergeMode ?? false

    // Create restore progress document
    const progress: RestoreProgress = {
      backupId,
      status: 'in-progress',
      collectionsProcessed: 0,
      totalCollections: collectionsToProcess.length,
      currentCollection: '',
      documentsProcessed: 0,
      totalDocuments: 0,
      startedAt: new Date(),
    }

    await setDoc(doc(db, 'restores', restoreId), {
      ...progress,
      startedAt: Timestamp.fromDate(progress.startedAt),
    })

    // Restore each collection
    for (const collectionName of collectionsToProcess) {
      progress.currentCollection = collectionName

      try {
        const collectionData = await getDoc(
          doc(db, 'backups', backupId, 'collections', collectionName)
        )

        if (collectionData.exists()) {
          const backupData = collectionData.data()
          const documents = backupData.documents || []

          if (!mergeMode) {
            // Delete existing documents
            const existingDocs = await getDocs(collection(db, collectionName))
            const batch = writeBatch(db)
            existingDocs.docs.forEach((docSnap) => {
              batch.delete(docSnap.ref)
            })
            if (existingDocs.docs.length > 0) {
              await batch.commit()
            }
          }

          // Restore documents
          const batch = writeBatch(db)
          documents.forEach((docData: any) => {
            batch.set(doc(db, collectionName, docData.id), docData.data)
          })
          if (documents.length > 0) {
            await batch.commit()
          }

          progress.documentsProcessed += documents.length
          progress.totalDocuments += documents.length
        }

        progress.collectionsProcessed += 1
      } catch (error) {
        console.error(`Error restoring collection ${collectionName}:`, error)
      }

      // Update progress
      await updateDoc(doc(db, 'restores', restoreId), {
        collectionsProcessed: progress.collectionsProcessed,
        currentCollection: collectionName,
      })
    }

    // Mark restore as completed
    progress.status = 'completed'
    progress.completedAt = new Date()

    await updateDoc(doc(db, 'restores', restoreId), {
      status: 'completed',
      completedAt: Timestamp.fromDate(progress.completedAt),
    })

    return progress
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    throw new Error(`Restore failed: ${errorMessage}`)
  }
}

// ==================== Backup Management ====================

/**
 * Get all backups
 */
export const getAllBackups = async (limitCount: number = 50): Promise<BackupMetadata[]> => {
  const q = query(
    collection(db, 'backups'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  )

  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnap: QueryDocumentSnapshot<DocumentData>) => {
    const data = docSnap.data()
    return {
      ...data,
      createdAt: data.createdAt?.toDate?.() || new Date(),
    } as BackupMetadata
  })
}

/**
 * Get backup by ID
 */
export const getBackupById = async (backupId: string): Promise<BackupMetadata | null> => {
  const docSnap = await getDoc(doc(db, 'backups', backupId))
  if (!docSnap.exists()) {
    return null
  }

  const data = docSnap.data()
  return {
    ...data,
    createdAt: data.createdAt?.toDate?.() || new Date(),
  } as BackupMetadata
}

/**
 * Delete backup
 */
export const deleteBackup = async (backupId: string): Promise<void> => {
  // Delete backup collections
  const backupDoc = await getDoc(doc(db, 'backups', backupId))
  if (backupDoc.exists()) {
    const backup = backupDoc.data() as BackupMetadata
    for (const collectionInfo of backup.collections) {
      await deleteDoc(
        doc(db, 'backups', backupId, 'collections', collectionInfo.name)
      )
    }
  }

  // Delete backup metadata
  await deleteDoc(doc(db, 'backups', backupId))
}

/**
 * Get storage usage information
 */
export const getStorageInfo = async (): Promise<StorageInfo> => {
  const backups = await getAllBackups(1000)

  const totalSize = backups.reduce((sum, backup) => sum + backup.size, 0)
  const MAX_STORAGE = 10 * 1024 * 1024 * 1024 // 10 GB default

  return {
    totalSize,
    usedSize: totalSize,
    availableSize: MAX_STORAGE - totalSize,
    backupCount: backups.length,
    oldestBackup: backups.length > 0 ? backups[backups.length - 1].createdAt : undefined,
    newestBackup: backups.length > 0 ? backups[0].createdAt : undefined,
  }
}

/**
 * Get expired backups based on retention policy
 */
export const getExpiredBackups = async (retentionDays: number = 30): Promise<BackupMetadata[]> => {
  const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000)

  const q = query(
    collection(db, 'backups'),
    where('createdAt', '<', Timestamp.fromDate(cutoffDate)),
    orderBy('createdAt', 'asc')
  )

  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnap: QueryDocumentSnapshot<DocumentData>) => {
    const data = docSnap.data()
    return {
      ...data,
      createdAt: data.createdAt?.toDate?.() || new Date(),
    } as BackupMetadata
  })
}

// ==================== Schedule Operations ====================

/**
 * Get backup schedule
 */
export const getBackupSchedule = async (): Promise<BackupSchedule | null> => {
  const docSnap = await getDoc(doc(db, 'settings', 'backupSchedule'))
  if (!docSnap.exists()) {
    return null
  }

  const data = docSnap.data()
  return {
    ...data,
    createdAt: data.createdAt?.toDate?.() || new Date(),
    updatedAt: data.updatedAt?.toDate?.() || new Date(),
    lastRunAt: data.lastRunAt?.toDate?.(),
    nextRunAt: data.nextRunAt?.toDate?.(),
  } as BackupSchedule
}

/**
 * Update backup schedule
 */
export const updateBackupSchedule = async (
  schedule: Partial<BackupSchedule>,
  userId: string
): Promise<BackupSchedule> => {
  const now = new Date()
  const scheduleData = {
    ...schedule,
    updatedAt: Timestamp.fromDate(now),
    lastRunAt: schedule.lastRunAt ? Timestamp.fromDate(schedule.lastRunAt) : undefined,
    nextRunAt: schedule.nextRunAt ? Timestamp.fromDate(schedule.nextRunAt) : undefined,
  }

  await setDoc(doc(db, 'settings', 'backupSchedule'), scheduleData, { merge: true })

  return {
    id: 'backupSchedule',
    ...schedule,
    updatedAt: now,
  } as BackupSchedule
}

/**
 * Execute scheduled backup if needed
 */
export const executeScheduledBackup = async (): Promise<BackupMetadata | null> => {
  try {
    const schedule = await getBackupSchedule()

    if (!schedule || !schedule.enabled) {
      return null
    }

    const now = new Date()

    // Check if it's time to run backup
    if (schedule.nextRunAt && now < schedule.nextRunAt) {
      return null
    }

    // Create backup
    const backup = await createBackup(
      `scheduled_backup_${now.toISOString()}`,
      'system',
      {
        description: 'Automated scheduled backup',
      }
    )

    // Update schedule
    const nextRun = calculateNextRun(schedule, now)
    await updateBackupSchedule(
      {
        ...schedule,
        lastRunAt: now,
        nextRunAt: nextRun,
      },
      'system'
    )

    // Clean up old backups based on retention
    const expiredBackups = await getExpiredBackups(schedule.retentionDays)
    const allBackups = await getAllBackups(1000)

    for (const expiredBackup of expiredBackups) {
      if (allBackups.length > schedule.retentionCount) {
        await deleteBackup(expiredBackup.id)
      }
    }

    return backup
  } catch (error) {
    console.error('Error executing scheduled backup:', error)
    return null
  }
}

/**
 * Calculate next run time for scheduled backup
 */
const calculateNextRun = (schedule: BackupSchedule, baseTime: Date): Date => {
  const next = new Date(baseTime)

  switch (schedule.frequency) {
    case 'daily':
      next.setDate(next.getDate() + 1)
      break
    case 'weekly':
      next.setDate(next.getDate() + 7)
      break
    case 'monthly':
      next.setMonth(next.getMonth() + 1)
      break
  }

  const [hours, minutes] = schedule.time.split(':').map(Number)
  next.setHours(hours, minutes, 0, 0)

  return next
}

// ==================== Restore History ====================

/**
 * Get restore history
 */
export const getRestoreHistory = async (limitCount: number = 50): Promise<RestoreProgress[]> => {
  const q = query(
    collection(db, 'restores'),
    orderBy('startedAt', 'desc'),
    limit(limitCount)
  )

  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnap: QueryDocumentSnapshot<DocumentData>) => {
    const data = docSnap.data()
    return {
      ...data,
      startedAt: data.startedAt?.toDate?.() || new Date(),
      completedAt: data.completedAt?.toDate?.(),
    } as RestoreProgress
  })
}

/**
 * Get restore progress by ID
 */
export const getRestoreProgress = async (restoreId: string): Promise<RestoreProgress | null> => {
  const docSnap = await getDoc(doc(db, 'restores', restoreId))
  if (!docSnap.exists()) {
    return null
  }

  const data = docSnap.data()
  return {
    ...data,
    startedAt: data.startedAt?.toDate?.() || new Date(),
    completedAt: data.completedAt?.toDate?.(),
  } as RestoreProgress
}

/**
 * Export backup metadata to JSON
 */
export const exportBackupMetadata = async (backupId: string): Promise<string> => {
  const backup = await getBackupById(backupId)
  if (!backup) {
    throw new Error('Backup not found')
  }

  return JSON.stringify(backup, null, 2)
}

/**
 * Verify backup integrity
 */
export const verifyBackupIntegrity = async (
  backupId: string
): Promise<{
  isValid: boolean
  errors: string[]
  warnings: string[]
}> => {
  const backup = await getBackupById(backupId)
  if (!backup) {
    return {
      isValid: false,
      errors: ['Backup not found'],
      warnings: [],
    }
  }

  const errors: string[] = []
  const warnings: string[] = []

  if (!backup.collections || backup.collections.length === 0) {
    errors.push('No collections found in backup')
  }

  if (backup.size === 0) {
    warnings.push('Backup size is 0 bytes')
  }

  if (backup.status === 'failed') {
    errors.push(`Backup failed: ${backup.error}`)
  }

  const maxAge = 90 * 24 * 60 * 60 * 1000
  if (Date.now() - backup.createdAt.getTime() > maxAge) {
    warnings.push('Backup is older than 90 days')
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  }
}
