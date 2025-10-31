import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  writeBatch,
  Timestamp
} from 'firebase/firestore'
import { db } from '@/lib/firebase/config'

// ============= TYPES & INTERFACES =============

export interface ImportRecord {
  id?: string
  importId: string
  rowNumber: number
  data: Record<string, any>
  status: 'pending' | 'processing' | 'success' | 'error'
  error?: string
  processedAt?: string
  createdAt?: string
}

export interface ImportJob {
  id?: string
  name: string
  description?: string
  fileSize: number
  totalRecords: number
  processedRecords: number
  successRecords: number
  errorRecords: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  headers: string[]
  mapping: Record<string, string>
  validationRules?: Record<string, any>
  createdAt?: string
  startedAt?: string
  completedAt?: string
  createdBy?: string
  updatedBy?: string
  estimatedTimeRemaining?: number
  importSpeed?: number
}

export interface ImportSchedule {
  id?: string
  enabled: boolean
  frequency: 'daily' | 'weekly' | 'monthly'
  time: string
  retentionDays: number
  lastRunAt?: string
  nextRunAt?: string
  createdAt?: string
  updatedAt?: string
}

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

export interface ImportResponse {
  success: boolean
  message?: string
  data?: ImportJob | ImportRecord | ImportRecord[] | Record<string, any>
  total?: number
  error?: string
}

export interface BulkImportStats {
  totalImports: number
  successfulImports: number
  failedImports: number
  totalRecordsProcessed: number
  totalRecordsSuccessful: number
  totalRecordsFailed: number
  averageProcessingTime: number
  averageImportSpeed: number
  recentImports: ImportJob[]
}

// ============= VALIDATION FUNCTIONS =============

export const validateImportJob = (job: Partial<ImportJob>): ValidationResult => {
  const errors: string[] = []

  if (!job.name || job.name.trim().length === 0) {
    errors.push('Import job name is required')
  } else if (job.name.length < 3) {
    errors.push('Import job name must be at least 3 characters')
  } else if (job.name.length > 100) {
    errors.push('Import job name must not exceed 100 characters')
  }

  if (!job.headers || job.headers.length === 0) {
    errors.push('CSV headers are required')
  }

  if (!job.mapping || Object.keys(job.mapping).length === 0) {
    errors.push('Field mapping is required')
  }

  if (typeof job.totalRecords !== 'number' || job.totalRecords <= 0) {
    errors.push('Total records must be a positive number')
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export const validateImportRecord = (record: Record<string, any>, rules?: Record<string, any>): ValidationResult => {
  const errors: string[] = []

  if (!record || typeof record !== 'object') {
    errors.push('Record must be a valid object')
    return { isValid: false, errors }
  }

  if (rules) {
    Object.entries(rules).forEach(([field, rule]: [string, any]) => {
      const value = record[field]

      // Required field check
      if (rule.required && (value === undefined || value === null || value === '')) {
        errors.push(`Field '${field}' is required`)
      }

      // Type check
      if (value !== undefined && value !== null && value !== '') {
        if (rule.type === 'email' && !isValidEmail(value)) {
          errors.push(`Field '${field}' must be a valid email`)
        }
        if (rule.type === 'number' && isNaN(Number(value))) {
          errors.push(`Field '${field}' must be a number`)
        }
        if (rule.type === 'date' && !isValidDate(value)) {
          errors.push(`Field '${field}' must be a valid date`)
        }
      }

      // Min/max length
      if (rule.minLength && String(value).length < rule.minLength) {
        errors.push(`Field '${field}' must be at least ${rule.minLength} characters`)
      }
      if (rule.maxLength && String(value).length > rule.maxLength) {
        errors.push(`Field '${field}' must not exceed ${rule.maxLength} characters`)
      }

      // Min/max value
      if (rule.min !== undefined && Number(value) < rule.min) {
        errors.push(`Field '${field}' must be at least ${rule.min}`)
      }
      if (rule.max !== undefined && Number(value) > rule.max) {
        errors.push(`Field '${field}' must not exceed ${rule.max}`)
      }

      // Enum check
      if (rule.enum && !rule.enum.includes(value)) {
        errors.push(`Field '${field}' must be one of: ${rule.enum.join(', ')}`)
      }
    })
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

const isValidDate = (date: string): boolean => {
  return !isNaN(Date.parse(date))
}

// ============= CSV PARSING =============

export const parseCSVFile = (
  fileContent: string,
  delimiter: string = ','
): { headers: string[]; rows: Record<string, any>[] } => {
  const lines = fileContent.trim().split('\n')
  if (lines.length === 0) {
    throw new Error('CSV file is empty')
  }

  // Parse headers
  const headers = lines[0].split(delimiter).map((h) => h.trim())
  if (headers.length === 0) {
    throw new Error('CSV file has no headers')
  }

  // Parse rows
  const rows: Record<string, any>[] = []
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(delimiter)
    if (values.length > 0 && values[0].trim() !== '') {
      const row: Record<string, any> = {}
      headers.forEach((header, index) => {
        row[header] = values[index]?.trim() || ''
      })
      rows.push(row)
    }
  }

  return { headers, rows }
}

export const csvToJSON = (
  rows: Record<string, any>[],
  mapping: Record<string, string>
): Record<string, any>[] => {
  return rows.map((row) => {
    const json: Record<string, any> = {}
    Object.entries(mapping).forEach(([csvField, jsonField]) => {
      json[jsonField] = row[csvField] || ''
    })
    return json
  })
}

// ============= SERVICE FUNCTIONS =============

/**
 * 1. Create a new import job
 */
export const createImportJob = async (
  jobData: Partial<ImportJob>,
  userId: string
): Promise<ImportResponse> => {
  try {
    const validation = validateImportJob(jobData)
    if (!validation.isValid) {
      return {
        success: false,
        message: validation.errors.join('; '),
        error: validation.errors.join('; '),
      }
    }

    const docRef = await addDoc(collection(db, 'import_jobs'), {
      name: jobData.name,
      description: jobData.description || '',
      fileSize: jobData.fileSize || 0,
      totalRecords: jobData.totalRecords || 0,
      processedRecords: 0,
      successRecords: 0,
      errorRecords: 0,
      status: 'pending',
      progress: 0,
      headers: jobData.headers || [],
      mapping: jobData.mapping || {},
      validationRules: jobData.validationRules || {},
      createdAt: Timestamp.now(),
      createdBy: userId,
      updatedBy: userId,
    })

    return {
      success: true,
      message: 'Import job created successfully',
      data: {
        id: docRef.id,
        ...jobData,
        processedRecords: 0,
        successRecords: 0,
        errorRecords: 0,
        status: 'pending',
        progress: 0,
        createdAt: new Date().toISOString(),
      },
    }
  } catch (error) {
    console.error('Error creating import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create import job',
    }
  }
}

/**
 * 2. Get all import jobs
 */
export const getAllImportJobs = async (): Promise<ImportResponse> => {
  try {
    const snapshot = await getDocs(collection(db, 'import_jobs'))
    const jobs = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as ImportJob[]

    return {
      success: true,
      message: 'Import jobs retrieved successfully',
      data: jobs,
      total: jobs.length,
    }
  } catch (error) {
    console.error('Error fetching import jobs:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch import jobs',
    }
  }
}

/**
 * 3. Get import job by ID
 */
export const getImportJobById = async (jobId: string): Promise<ImportResponse> => {
  try {
    const docSnap = await getDocs(query(collection(db, 'import_jobs'), where('id', '==', jobId)))
    
    if (docSnap.empty) {
      return {
        success: false,
        error: 'Import job not found',
      }
    }

    return {
      success: true,
      message: 'Import job retrieved successfully',
      data: {
        id: docSnap.docs[0].id,
        ...docSnap.docs[0].data(),
      } as ImportJob,
    }
  } catch (error) {
    console.error('Error fetching import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch import job',
    }
  }
}

/**
 * 4. Update import job
 */
export const updateImportJob = async (
  jobId: string,
  updates: Partial<ImportJob>,
  userId: string
): Promise<ImportResponse> => {
  try {
    const jobRef = doc(db, 'import_jobs', jobId)
    
    await updateDoc(jobRef, {
      ...updates,
      updatedBy: userId,
      updatedAt: Timestamp.now(),
    })

    return {
      success: true,
      message: 'Import job updated successfully',
      data: {
        id: jobId,
        ...updates,
      } as ImportJob,
    }
  } catch (error) {
    console.error('Error updating import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update import job',
    }
  }
}

/**
 * 5. Start import processing
 */
export const startImportProcessing = async (
  jobId: string,
  records: Record<string, any>[],
  userId: string
): Promise<ImportResponse> => {
  try {
    // Update job status to processing
    await updateImportJob(jobId, { status: 'processing', startedAt: new Date().toISOString() }, userId)

    // Create import records
    const batch = writeBatch(db)
    records.forEach((data, index) => {
      const docRef = doc(collection(db, `import_jobs/${jobId}/records`))
      batch.set(docRef, {
        importId: jobId,
        rowNumber: index + 1,
        data,
        status: 'pending',
        createdAt: Timestamp.now(),
      })
    })

    await batch.commit()

    return {
      success: true,
      message: `Started processing ${records.length} records for import job`,
      data: {
        id: jobId,
      } as ImportJob,
    }
  } catch (error) {
    console.error('Error starting import processing:', error)
    await updateImportJob(jobId, { status: 'failed' }, userId)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to start import processing',
    }
  }
}

/**
 * 6. Process import record
 */
export const processImportRecord = async (
  jobId: string,
  recordId: string,
  validationRules?: Record<string, any>
): Promise<ImportResponse> => {
  try {
    const recordRef = doc(db, `import_jobs/${jobId}/records/${recordId}`)
    const recordSnap = await getDocs(query(collection(db, `import_jobs/${jobId}/records`), where('id', '==', recordId)))

    if (recordSnap.empty) {
      return {
        success: false,
        error: 'Import record not found',
      }
    }

    const record = recordSnap.docs[0].data() as ImportRecord
    const validation = validateImportRecord(record.data, validationRules)

    if (!validation.isValid) {
      await updateDoc(recordRef, {
        status: 'error',
        error: validation.errors.join('; '),
        processedAt: Timestamp.now(),
      })

      return {
        success: false,
        error: validation.errors.join('; '),
      }
    }

    await updateDoc(recordRef, {
      status: 'success',
      processedAt: Timestamp.now(),
    })

    return {
      success: true,
      message: 'Import record processed successfully',
      data: record,
    }
  } catch (error) {
    console.error('Error processing import record:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to process import record',
    }
  }
}

/**
 * 7. Get import records
 */
export const getImportRecords = async (jobId: string, status?: string): Promise<ImportResponse> => {
  try {
    let q = query(collection(db, `import_jobs/${jobId}/records`))
    
    if (status) {
      q = query(collection(db, `import_jobs/${jobId}/records`), where('status', '==', status))
    }

    const snapshot = await getDocs(q)
    const records = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as ImportRecord[]

    return {
      success: true,
      message: 'Import records retrieved successfully',
      data: records,
      total: records.length,
    }
  } catch (error) {
    console.error('Error fetching import records:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch import records',
    }
  }
}

/**
 * 8. Complete import job
 */
export const completeImportJob = async (
  jobId: string,
  userId: string
): Promise<ImportResponse> => {
  try {
    const recordsResponse = await getImportRecords(jobId)
    const records = (recordsResponse.data as ImportRecord[]) || []

    const successCount = records.filter((r) => r.status === 'success').length
    const errorCount = records.filter((r) => r.status === 'error').length

    await updateImportJob(
      jobId,
      {
        status: 'completed',
        processedRecords: records.length,
        successRecords: successCount,
        errorRecords: errorCount,
        progress: 100,
        completedAt: new Date().toISOString(),
      },
      userId
    )

    return {
      success: true,
      message: `Import job completed: ${successCount} successful, ${errorCount} failed`,
    }
  } catch (error) {
    console.error('Error completing import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to complete import job',
    }
  }
}

/**
 * 9. Cancel import job
 */
export const cancelImportJob = async (jobId: string, userId: string): Promise<ImportResponse> => {
  try {
    await updateImportJob(jobId, { status: 'failed' }, userId)

    return {
      success: true,
      message: 'Import job cancelled successfully',
    }
  } catch (error) {
    console.error('Error cancelling import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to cancel import job',
    }
  }
}

/**
 * 10. Retry failed records
 */
export const retryFailedRecords = async (
  jobId: string,
  validationRules?: Record<string, any>
): Promise<ImportResponse> => {
  try {
    const recordsResponse = await getImportRecords(jobId, 'error')
    const failedRecords = (recordsResponse.data as ImportRecord[]) || []

    let retryCount = 0
    for (const record of failedRecords) {
      const result = await processImportRecord(jobId, record.id || '', validationRules)
      if (result.success) {
        retryCount++
      }
    }

    return {
      success: true,
      message: `Retried ${retryCount} failed records`,
      data: {
        retriedCount: retryCount,
        totalFailed: failedRecords.length,
      } as any,
    }
  } catch (error) {
    console.error('Error retrying failed records:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to retry failed records',
    }
  }
}

/**
 * 11. Delete import job
 */
export const deleteImportJob = async (jobId: string): Promise<ImportResponse> => {
  try {
    const jobRef = doc(db, 'import_jobs', jobId)
    await deleteDoc(jobRef)

    return {
      success: true,
      message: 'Import job deleted successfully',
    }
  } catch (error) {
    console.error('Error deleting import job:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to delete import job',
    }
  }
}

/**
 * 12. Get bulk import statistics
 */
export const getBulkImportStats = async (): Promise<BulkImportStats> => {
  try {
    const jobsResponse = await getAllImportJobs()
    const jobs = (jobsResponse.data as ImportJob[]) || []

    const successfulImports = jobs.filter((j) => j.status === 'completed').length
    const failedImports = jobs.filter((j) => j.status === 'failed').length
    const totalRecordsProcessed = jobs.reduce((sum, j) => sum + (j.processedRecords || 0), 0)
    const totalRecordsSuccessful = jobs.reduce((sum, j) => sum + (j.successRecords || 0), 0)
    const totalRecordsFailed = jobs.reduce((sum, j) => sum + (j.errorRecords || 0), 0)

    const completedJobs = jobs.filter((j) => j.status === 'completed' && j.startedAt && j.completedAt)
    const avgProcessingTime =
      completedJobs.length > 0
        ? completedJobs.reduce((sum, j) => {
            const start = new Date(j.startedAt!).getTime()
            const end = new Date(j.completedAt!).getTime()
            return sum + (end - start)
          }, 0) / completedJobs.length
        : 0

    const avgImportSpeed =
      completedJobs.length > 0
        ? completedJobs.reduce((sum, j) => sum + (j.importSpeed || 0), 0) / completedJobs.length
        : 0

    return {
      totalImports: jobs.length,
      successfulImports,
      failedImports,
      totalRecordsProcessed,
      totalRecordsSuccessful,
      totalRecordsFailed,
      averageProcessingTime: Math.round(avgProcessingTime),
      averageImportSpeed: Math.round(avgImportSpeed * 100) / 100,
      recentImports: jobs.slice(-5).reverse(),
    }
  } catch (error) {
    console.error('Error fetching bulk import stats:', error)
    return {
      totalImports: 0,
      successfulImports: 0,
      failedImports: 0,
      totalRecordsProcessed: 0,
      totalRecordsSuccessful: 0,
      totalRecordsFailed: 0,
      averageProcessingTime: 0,
      averageImportSpeed: 0,
      recentImports: [],
    }
  }
}

/**
 * 13. Export import errors to CSV
 */
export const exportImportErrors = async (jobId: string): Promise<string> => {
  try {
    const recordsResponse = await getImportRecords(jobId, 'error')
    const errorRecords = (recordsResponse.data as ImportRecord[]) || []

    if (errorRecords.length === 0) {
      return ''
    }

    // Create CSV header
    const headers = ['Row Number', 'Error', ...Object.keys(errorRecords[0].data || {})]
    const csvContent = [
      headers.join(','),
      ...errorRecords.map((record) =>
        [
          record.rowNumber,
          `"${record.error || ''}"`,
          ...Object.values(record.data || {}).map((v) => `"${v}"`),
        ].join(',')
      ),
    ].join('\n')

    return csvContent
  } catch (error) {
    console.error('Error exporting import errors:', error)
    return ''
  }
}

/**
 * 14. Batch update import records status
 */
export const bulkUpdateRecordsStatus = async (
  jobId: string,
  recordIds: string[],
  status: 'pending' | 'processing' | 'success' | 'error'
): Promise<ImportResponse> => {
  try {
    const batch = writeBatch(db)

    recordIds.forEach((recordId) => {
      const recordRef = doc(db, `import_jobs/${jobId}/records/${recordId}`)
      batch.update(recordRef, { status })
    })

    await batch.commit()

    return {
      success: true,
      message: `Updated ${recordIds.length} records to status '${status}'`,
    }
  } catch (error) {
    console.error('Error updating records status:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update records status',
    }
  }
}

/**
 * 15. Estimate import progress
 */
export const estimateImportProgress = async (jobId: string): Promise<ImportResponse> => {
  try {
    const recordsResponse = await getImportRecords(jobId)
    const records = (recordsResponse.data as ImportRecord[]) || []

    const processedCount = records.filter((r) => r.status !== 'pending').length
    const progress = Math.round((processedCount / records.length) * 100)

    const remainingCount = records.filter((r) => r.status === 'pending').length
    const successCount = records.filter((r) => r.status === 'success').length
    const errorCount = records.filter((r) => r.status === 'error').length

    // Estimate speed: records per second
    const firstProcessedRecord = records.find((r) => r.processedAt)
    let estimatedTimeRemaining = 0

    if (firstProcessedRecord) {
      const startTime = new Date(firstProcessedRecord.createdAt!).getTime()
      const processingTime = new Date().getTime() - startTime
      const avgTimePerRecord = processingTime / successCount
      estimatedTimeRemaining = Math.ceil((remainingCount * avgTimePerRecord) / 1000)
    }

    return {
      success: true,
      message: 'Import progress estimated',
      data: {
        progress,
        processedCount,
        remainingCount,
        successCount,
        errorCount,
        estimatedTimeRemaining,
      } as any,
    }
  } catch (error) {
    console.error('Error estimating import progress:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to estimate import progress',
    }
  }
}
