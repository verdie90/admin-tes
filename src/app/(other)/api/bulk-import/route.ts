import { NextRequest, NextResponse } from 'next/server'
import {
  createImportJob,
  getAllImportJobs,
  getImportJobById,
  updateImportJob,
  startImportProcessing,
  processImportRecord,
  getImportRecords,
  completeImportJob,
  cancelImportJob,
  retryFailedRecords,
  deleteImportJob,
  getBulkImportStats,
  exportImportErrors,
  bulkUpdateRecordsStatus,
  estimateImportProgress,
  parseCSVFile,
  csvToJSON,
  validateImportJob,
  validateImportRecord,
  type ImportJob,
  type ImportRecord,
} from '@/lib/firestore/bulkImportService'

// ============= GET ENDPOINTS =============

async function handleGet(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action')
  const jobId = searchParams.get('jobId')
  const recordStatus = searchParams.get('status')

  try {
    // Get all import jobs
    if (!action && !jobId) {
      const response = await getAllImportJobs()
      return NextResponse.json(response)
    }

    // Get job by ID
    if (jobId && !action) {
      const response = await getImportJobById(jobId)
      return NextResponse.json(response)
    }

    // Get statistics
    if (action === 'statistics') {
      const stats = await getBulkImportStats()
      return NextResponse.json({
        success: true,
        message: 'Bulk import statistics retrieved',
        data: stats,
      })
    }

    // Get import records
    if (action === 'records' && jobId) {
      const response = await getImportRecords(jobId, recordStatus || undefined)
      return NextResponse.json(response)
    }

    // Export errors
    if (action === 'export-errors' && jobId) {
      const csv = await exportImportErrors(jobId)
      if (!csv) {
        return NextResponse.json(
          { success: false, error: 'No error records to export' },
          { status: 400 }
        )
      }
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="import_errors_${jobId}.csv"`,
        },
      })
    }

    // Estimate progress
    if (action === 'progress' && jobId) {
      const response = await estimateImportProgress(jobId)
      return NextResponse.json(response)
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error in GET /api/bulk-import:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}

// ============= POST ENDPOINTS =============

async function handlePost(request: NextRequest) {
  try {
    const body = await request.json()
    const { action, userId = 'system' } = body

    // Create import job
    if (action === 'create') {
      const { name, description, fileSize, totalRecords, headers, mapping, validationRules } = body
      
      // Validate input
      const validation = validateImportJob({
        name,
        description,
        fileSize,
        totalRecords,
        headers,
        mapping,
        validationRules,
      })

      if (!validation.isValid) {
        return NextResponse.json(
          { success: false, error: validation.errors.join('; ') },
          { status: 400 }
        )
      }

      const response = await createImportJob(
        {
          name,
          description,
          fileSize,
          totalRecords,
          headers,
          mapping,
          validationRules,
        },
        userId
      )

      return NextResponse.json(response, { status: response.success ? 201 : 400 })
    }

    // Update import job
    if (action === 'update') {
      const { jobId, updates } = body

      if (!jobId) {
        return NextResponse.json(
          { success: false, error: 'Job ID is required' },
          { status: 400 }
        )
      }

      const response = await updateImportJob(jobId, updates, userId)
      return NextResponse.json(response)
    }

    // Start import processing
    if (action === 'start') {
      const { jobId, records } = body

      if (!jobId || !records || !Array.isArray(records)) {
        return NextResponse.json(
          { success: false, error: 'Job ID and records array are required' },
          { status: 400 }
        )
      }

      const response = await startImportProcessing(jobId, records, userId)
      return NextResponse.json(response)
    }

    // Process single record
    if (action === 'process-record') {
      const { jobId, recordId, validationRules } = body

      if (!jobId || !recordId) {
        return NextResponse.json(
          { success: false, error: 'Job ID and record ID are required' },
          { status: 400 }
        )
      }

      const response = await processImportRecord(jobId, recordId, validationRules)
      return NextResponse.json(response)
    }

    // Complete import job
    if (action === 'complete') {
      const { jobId } = body

      if (!jobId) {
        return NextResponse.json(
          { success: false, error: 'Job ID is required' },
          { status: 400 }
        )
      }

      const response = await completeImportJob(jobId, userId)
      return NextResponse.json(response)
    }

    // Cancel import job
    if (action === 'cancel') {
      const { jobId } = body

      if (!jobId) {
        return NextResponse.json(
          { success: false, error: 'Job ID is required' },
          { status: 400 }
        )
      }

      const response = await cancelImportJob(jobId, userId)
      return NextResponse.json(response)
    }

    // Retry failed records
    if (action === 'retry') {
      const { jobId, validationRules } = body

      if (!jobId) {
        return NextResponse.json(
          { success: false, error: 'Job ID is required' },
          { status: 400 }
        )
      }

      const response = await retryFailedRecords(jobId, validationRules)
      return NextResponse.json(response)
    }

    // Bulk update records status
    if (action === 'bulk-update-status') {
      const { jobId, recordIds, status } = body

      if (!jobId || !recordIds || !status) {
        return NextResponse.json(
          { success: false, error: 'Job ID, record IDs, and status are required' },
          { status: 400 }
        )
      }

      if (!['pending', 'processing', 'success', 'error'].includes(status)) {
        return NextResponse.json(
          { success: false, error: 'Invalid status value' },
          { status: 400 }
        )
      }

      const response = await bulkUpdateRecordsStatus(jobId, recordIds, status)
      return NextResponse.json(response)
    }

    // Delete import job
    if (action === 'delete') {
      const { jobId } = body

      if (!jobId) {
        return NextResponse.json(
          { success: false, error: 'Job ID is required' },
          { status: 400 }
        )
      }

      const response = await deleteImportJob(jobId)
      return NextResponse.json(response)
    }

    // Parse CSV
    if (action === 'parse-csv') {
      const { fileContent, delimiter } = body

      if (!fileContent) {
        return NextResponse.json(
          { success: false, error: 'File content is required' },
          { status: 400 }
        )
      }

      try {
        const { headers, rows } = parseCSVFile(fileContent, delimiter || ',')
        return NextResponse.json({
          success: true,
          message: 'CSV parsed successfully',
          data: { headers, rows, totalRecords: rows.length },
        })
      } catch (err) {
        return NextResponse.json(
          { success: false, error: err instanceof Error ? err.message : 'Failed to parse CSV' },
          { status: 400 }
        )
      }
    }

    // Convert CSV to JSON with mapping
    if (action === 'csv-to-json') {
      const { rows, mapping } = body

      if (!rows || !mapping) {
        return NextResponse.json(
          { success: false, error: 'Rows and mapping are required' },
          { status: 400 }
        )
      }

      try {
        const jsonData = csvToJSON(rows, mapping)
        return NextResponse.json({
          success: true,
          message: 'CSV converted to JSON successfully',
          data: jsonData,
        })
      } catch (err) {
        return NextResponse.json(
          { success: false, error: err instanceof Error ? err.message : 'Failed to convert CSV' },
          { status: 400 }
        )
      }
    }

    // Validate record
    if (action === 'validate-record') {
      const { record, validationRules } = body

      if (!record) {
        return NextResponse.json(
          { success: false, error: 'Record is required' },
          { status: 400 }
        )
      }

      const validation = validateImportRecord(record, validationRules)
      return NextResponse.json({
        success: validation.isValid,
        message: validation.isValid ? 'Record is valid' : 'Record validation failed',
        data: {
          isValid: validation.isValid,
          errors: validation.errors,
        },
      })
    }

    return NextResponse.json(
      { success: false, error: 'Invalid action' },
      { status: 400 }
    )
  } catch (error) {
    console.error('Error in POST /api/bulk-import:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error',
      },
      { status: 500 }
    )
  }
}

// ============= MAIN HANDLER =============

export async function GET(request: NextRequest) {
  return handleGet(request)
}

export async function POST(request: NextRequest) {
  return handlePost(request)
}
