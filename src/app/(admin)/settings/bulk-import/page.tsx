'use client'
import { useState, useEffect, useCallback } from 'react'
import PageTitle from '@/components/PageTitle'
import Spinner from '@/components/Spinner'
import {
  Card,
  Col,
  Row,
  Button,
  Table,
  Badge,
  Form,
  Modal,
  Alert,
  ProgressBar,
  Pagination,
  InputGroup,
} from 'react-bootstrap'
import { toast } from 'react-toastify'
import {
  Upload,
  Download,
  Play,
  Pause,
  Trash2,
  CheckCircle,
  AlertCircle,
  Clock,
  Search,
  Settings,
  FileText,
  Database,
  TrendingUp,
} from 'lucide-react'

interface ImportJob {
  id: string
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
  createdAt: string
  startedAt?: string
  completedAt?: string
}

interface ImportRecord {
  id: string
  rowNumber: number
  status: 'pending' | 'processing' | 'success' | 'error'
  error?: string
  data: Record<string, any>
}

interface BulkImportStats {
  totalImports: number
  successfulImports: number
  failedImports: number
  totalRecordsProcessed: number
  totalRecordsSuccessful: number
  totalRecordsFailed: number
  averageProcessingTime: number
  averageImportSpeed: number
}

const BulkImportSettings = () => {
  // ============= STATE =============
  const [jobs, setJobs] = useState<ImportJob[]>([])
  const [filteredJobs, setFilteredJobs] = useState<ImportJob[]>([])
  const [stats, setStats] = useState<BulkImportStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [showMappingModal, setShowMappingModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedJob, setSelectedJob] = useState<ImportJob | null>(null)
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [csvHeaders, setCsvHeaders] = useState<string[]>([])
  const [csvRows, setCsvRows] = useState<Record<string, any>[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [importRecords, setImportRecords] = useState<ImportRecord[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'processing' | 'completed' | 'failed'>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // ============= EFFECTS =============

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [jobs, searchTerm, statusFilter])

  // ============= FETCH FUNCTIONS =============

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      const [jobsRes, statsRes] = await Promise.all([
        fetch('/api/bulk-import'),
        fetch('/api/bulk-import?action=statistics'),
      ])

      if (jobsRes.ok) {
        const jobsData = await jobsRes.json()
        setJobs(jobsData.data || [])
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json()
        setStats(statsData.data)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
      toast.error('Failed to load bulk import data')
    } finally {
      setLoading(false)
    }
  }, [])

  // ============= FILTER FUNCTIONS =============

  const applyFilters = () => {
    let filtered = jobs

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (job) =>
          job.name.toLowerCase().includes(term) ||
          job.description?.toLowerCase().includes(term)
      )
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((job) => job.status === statusFilter)
    }

    setFilteredJobs(filtered)
    setCurrentPage(1)
  }

  // ============= FILE HANDLING =============

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.csv')) {
      toast.error('Please select a CSV file')
      return
    }

    setCsvFile(file)

    try {
      const fileContent = await file.text()
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'parse-csv', fileContent }),
      })

      const data = await response.json()
      if (data.success) {
        setCsvHeaders(data.data.headers)
        setCsvRows(data.data.rows)
        setMapping(
          data.data.headers.reduce((acc: Record<string, string>, h: string) => {
            acc[h] = h
            return acc
          }, {})
        )
        setShowMappingModal(true)
      } else {
        toast.error(data.error || 'Failed to parse CSV')
      }
    } catch (error) {
      console.error('Error parsing CSV:', error)
      toast.error('Failed to parse CSV file')
    }
  }

  // ============= IMPORT OPERATIONS =============

  const handleCreateImport = async () => {
    if (!csvFile || !csvHeaders.length) {
      toast.error('Please select a CSV file first')
      return
    }

    try {
      setUploading(true)
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: csvFile.name.replace('.csv', ''),
          description: `Imported from ${csvFile.name}`,
          fileSize: csvFile.size,
          totalRecords: csvRows.length,
          headers: csvHeaders,
          mapping,
          userId: 'current-user',
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Import job created successfully')
        setShowMappingModal(false)
        setCsvFile(null)
        setCsvHeaders([])
        setCsvRows([])
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to create import job')
      }
    } catch (error) {
      console.error('Error creating import:', error)
      toast.error('Failed to create import job')
    } finally {
      setUploading(false)
    }
  }

  const handleStartImport = async (jobId: string) => {
    try {
      setProcessing(true)
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          jobId,
          records: csvRows,
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Import started')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to start import')
      }
    } catch (error) {
      console.error('Error starting import:', error)
      toast.error('Failed to start import')
    } finally {
      setProcessing(false)
    }
  }

  const handleCompleteImport = async (jobId: string) => {
    try {
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete',
          jobId,
          userId: 'current-user',
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Import completed')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to complete import')
      }
    } catch (error) {
      console.error('Error completing import:', error)
      toast.error('Failed to complete import')
    }
  }

  const handleCancelImport = async (jobId: string) => {
    if (!confirm('Are you sure you want to cancel this import?')) return

    try {
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'cancel',
          jobId,
          userId: 'current-user',
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Import cancelled')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to cancel import')
      }
    } catch (error) {
      console.error('Error cancelling import:', error)
      toast.error('Failed to cancel import')
    }
  }

  const handleDeleteImport = async (jobId: string) => {
    if (!confirm('Are you sure you want to delete this import job?')) return

    try {
      const response = await fetch('/api/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          jobId,
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Import job deleted')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to delete import job')
      }
    } catch (error) {
      console.error('Error deleting import:', error)
      toast.error('Failed to delete import job')
    }
  }

  const handleExportErrors = async (jobId: string) => {
    try {
      const response = await fetch(`/api/bulk-import?action=export-errors&jobId=${jobId}`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `import_errors_${jobId}.csv`
        a.click()
        window.URL.revokeObjectURL(url)
        toast.success('Error report downloaded')
      } else {
        toast.error('No errors to export')
      }
    } catch (error) {
      console.error('Error exporting errors:', error)
      toast.error('Failed to export errors')
    }
  }

  const handleViewDetails = async (job: ImportJob) => {
    setSelectedJob(job)
    try {
      const response = await fetch(`/api/bulk-import?action=records&jobId=${job.id}`)
      const data = await response.json()
      if (data.success) {
        setImportRecords(data.data || [])
      }
    } catch (error) {
      console.error('Error fetching records:', error)
      toast.error('Failed to fetch import records')
    }
    setShowDetailsModal(true)
  }

  // ============= UTILITY FUNCTIONS =============

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge bg="success">Completed</Badge>
      case 'failed':
        return <Badge bg="danger">Failed</Badge>
      case 'processing':
        return <Badge bg="warning">Processing</Badge>
      case 'pending':
        return <Badge bg="secondary">Pending</Badge>
      default:
        return <Badge bg="secondary">{status}</Badge>
    }
  }

  const getRecordStatusBadge = (status: string) => {
    switch (status) {
      case 'success':
        return <Badge bg="success">Success</Badge>
      case 'error':
        return <Badge bg="danger">Error</Badge>
      case 'processing':
        return <Badge bg="warning">Processing</Badge>
      default:
        return <Badge bg="secondary">Pending</Badge>
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString()
  }

  // Pagination
  const paginatedJobs = filteredJobs.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )
  const totalPages = Math.ceil(filteredJobs.length / itemsPerPage)

  // ============= RENDER =============

  if (loading) {
    return (
      <>
        <PageTitle title="Bulk Import" subTitle="Import data from CSV files with validation and progress tracking" />
        <Card>
          <Card.Body className="text-center py-5">
            <Spinner />
          </Card.Body>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageTitle title="Bulk Import" subTitle="Import data from CSV files with validation and progress tracking" />

      {/* Information Alert */}
      <Alert variant="info" className="mb-4">
        <strong>ℹ️ Bulk Import Guide:</strong> Upload CSV files, map fields, validate data, and import records in batches. 
        Track progress in real-time and export errors for review.
      </Alert>

      {/* Statistics Dashboard */}
      {stats && (
        <Row className="mb-4">
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100 border-0 shadow-sm">
              <Card.Body className="d-flex align-items-center">
                <div className="me-3" style={{ color: '#0d6efd' }}>
                  <Upload size={32} />
                </div>
                <div>
                  <h6 className="mb-0 text-muted small">Total Imports</h6>
                  <h3 className="mb-0">{stats.totalImports}</h3>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100 border-0 shadow-sm">
              <Card.Body className="d-flex align-items-center">
                <div className="me-3" style={{ color: '#198754' }}>
                  <CheckCircle size={32} />
                </div>
                <div>
                  <h6 className="mb-0 text-muted small">Records Processed</h6>
                  <h3 className="mb-0">{stats.totalRecordsProcessed.toLocaleString()}</h3>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100 border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex align-items-center mb-2">
                  <TrendingUp size={20} className="me-2" style={{ color: '#0dcaf0' }} />
                  <h6 className="mb-0 text-muted small">Success Rate</h6>
                </div>
                <h3 className="mb-0">
                  {stats.totalRecordsProcessed > 0
                    ? Math.round((stats.totalRecordsSuccessful / stats.totalRecordsProcessed) * 100)
                    : 0}
                  %
                </h3>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100 border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex align-items-center mb-2">
                  <Database size={20} className="me-2" style={{ color: '#fd7e14' }} />
                  <h6 className="mb-0 text-muted small">Avg Speed</h6>
                </div>
                <h3 className="mb-0">{stats.averageImportSpeed}</h3>
                <small className="text-muted">records/sec</small>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      <Row>
        <Col lg={8}>
          <Card className="mb-4 border-0 shadow-sm">
            <Card.Header className="bg-light border-0 d-flex justify-content-between align-items-center py-3">
              <h5 className="mb-0">
                <FileText size={20} className="me-2 d-inline" />
                Import Jobs
              </h5>
              <Button 
                variant="primary" 
                size="sm" 
                onClick={() => setShowUploadModal(true)}
                className="d-flex align-items-center"
              >
                <Upload size={16} className="me-1" />
                New Import
              </Button>
            </Card.Header>
            <Card.Body>
              {/* Search and Filter */}
              <div className="mb-4">
                <Row className="g-3">
                  <Col md={6}>
                    <InputGroup>
                      <InputGroup.Text>
                        <Search size={18} />
                      </InputGroup.Text>
                      <Form.Control
                        placeholder="Search imports..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </InputGroup>
                  </Col>
                  <Col md={6}>
                    <Form.Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                    >
                      <option value="all">All Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="processing">Processing</option>
                      <option value="completed">Completed</option>
                      <option value="failed">Failed</option>
                    </Form.Select>
                  </Col>
                </Row>
              </div>

              {paginatedJobs.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <p>
                    {jobs.length === 0
                      ? 'No imports yet. Create your first import to get started.'
                      : 'No matching imports found.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <Table hover striped bordered className="mb-0">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Records</th>
                          <th>Progress</th>
                          <th>Status</th>
                          <th>Created</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedJobs.map((job) => (
                          <tr key={job.id}>
                            <td className="fw-500">{job.name}</td>
                            <td>
                              <span className="badge bg-secondary">
                                {job.successRecords}/{job.totalRecords}
                              </span>
                            </td>
                            <td style={{ width: '150px' }}>
                              <ProgressBar
                                now={job.progress}
                                label={`${job.progress}%`}
                                className="mb-0"
                                style={{ height: '20px', fontSize: '12px' }}
                              />
                            </td>
                            <td>{getStatusBadge(job.status)}</td>
                            <td className="small text-muted">{formatDate(job.createdAt)}</td>
                            <td>
                              {job.status === 'pending' && (
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="btn-sm p-0 me-2"
                                  onClick={() => handleStartImport(job.id)}
                                  disabled={processing}
                                  title="Start import"
                                >
                                  <Play size={16} />
                                </Button>
                              )}
                              {job.status === 'processing' && (
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="btn-sm p-0 me-2"
                                  onClick={() => handleCancelImport(job.id)}
                                  title="Cancel import"
                                >
                                  <Pause size={16} />
                                </Button>
                              )}
                              {job.errorRecords > 0 && (
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="btn-sm p-0 me-2 text-warning"
                                  onClick={() => handleExportErrors(job.id)}
                                  title="Export errors"
                                >
                                  <Download size={16} />
                                </Button>
                              )}
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm p-0 me-2 text-info"
                                onClick={() => handleViewDetails(job)}
                                title="View details"
                              >
                                <Settings size={16} />
                              </Button>
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm p-0 text-danger"
                                onClick={() => handleDeleteImport(job.id)}
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="d-flex justify-content-center mt-4">
                      <Pagination>
                        <Pagination.First
                          onClick={() => setCurrentPage(1)}
                          disabled={currentPage === 1}
                        />
                        <Pagination.Prev
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                        />
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <Pagination.Item
                            key={page}
                            active={page === currentPage}
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </Pagination.Item>
                        ))}
                        <Pagination.Next
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                        />
                        <Pagination.Last
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={currentPage === totalPages}
                        />
                      </Pagination>
                    </div>
                  )}

                  <div className="text-center mt-3 text-muted small">
                    Showing {(currentPage - 1) * itemsPerPage + 1} to{' '}
                    {Math.min(currentPage * itemsPerPage, filteredJobs.length)} of {filteredJobs.length} imports
                  </div>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="mb-3 border-0 shadow-sm">
            <Card.Header className="bg-light border-0 py-3">
              <h5 className="mb-0">
                <AlertCircle size={18} className="me-2 d-inline" />
                Import Tips
              </h5>
            </Card.Header>
            <Card.Body>
              <ul className="small text-muted mb-0">
                <li className="mb-2">CSV files must have headers in the first row</li>
                <li className="mb-2">Map CSV columns to database fields correctly</li>
                <li className="mb-2">Validation rules are applied per record</li>
                <li className="mb-2">Failed records can be retried or exported</li>
                <li className="mb-2">Large imports are processed in batches (500/batch)</li>
                <li className="mb-2">Progress is updated in real-time</li>
              </ul>
            </Card.Body>
          </Card>

          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-light border-0 py-3">
              <h5 className="mb-0">
                <Clock size={18} className="me-2 d-inline" />
                Import Status
              </h5>
            </Card.Header>
            <Card.Body>
              {selectedJob ? (
                <>
                  <p className="mb-2">
                    <strong>{selectedJob.name}</strong>
                  </p>
                  <div className="mb-3">
                    <small className="text-muted">Total Records</small>
                    <h6>{selectedJob.totalRecords}</h6>
                  </div>
                  <div className="mb-3">
                    <small className="text-muted">Processed</small>
                    <h6>{selectedJob.processedRecords}</h6>
                  </div>
                  <div className="mb-3">
                    <ProgressBar now={selectedJob.progress} label={`${selectedJob.progress}%`} />
                  </div>
                  <div className="d-grid gap-2">
                    {selectedJob.status === 'pending' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleStartImport(selectedJob.id)}
                      >
                        <Play size={16} className="me-1" />
                        Start Import
                      </Button>
                    )}
                    {selectedJob.status === 'processing' && (
                      <Button
                        variant="warning"
                        size="sm"
                        onClick={() => handleCancelImport(selectedJob.id)}
                      >
                        <Pause size={16} className="me-1" />
                        Pause Import
                      </Button>
                    )}
                    {selectedJob.status === 'completed' && (
                      <Button variant="success" size="sm" disabled>
                        <CheckCircle size={16} className="me-1" />
                        Completed
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-muted small">Select an import to view details</p>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Upload Modal */}
      <Modal show={showUploadModal} onHide={() => setShowUploadModal(false)} centered>
        <Modal.Header closeButton className="border-0 py-3">
          <Modal.Title className="fw-bold">
            <Upload size={18} className="me-2 d-inline" />
            Upload CSV File
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="py-4">
          <Form.Group className="mb-3">
            <Form.Label className="fw-500">Select CSV File</Form.Label>
            <Form.Control
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={uploading}
              className="border-2"
            />
            <Form.Text className="text-muted">
              <FileText size={14} className="me-1 d-inline" />
              Upload a CSV file to get started
            </Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer className="border-0 py-3">
          <Button
            variant="secondary"
            onClick={() => {
              setShowUploadModal(false)
              setCsvFile(null)
            }}
          >
            Cancel
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Field Mapping Modal */}
      <Modal show={showMappingModal} onHide={() => setShowMappingModal(false)} centered size="lg">
        <Modal.Header closeButton className="border-0 py-3">
          <Modal.Title className="fw-bold">
            <Settings size={18} className="me-2 d-inline" />
            Map CSV Fields
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="py-4">
          <Alert variant="info" className="mb-3">
            <AlertCircle size={14} className="me-2 d-inline" />
            Map your CSV columns to database fields
          </Alert>
          <div className="table-responsive">
            <Table size="sm" hover>
              <thead>
                <tr className="bg-light">
                  <th>CSV Column</th>
                  <th>Database Field</th>
                </tr>
              </thead>
              <tbody>
                {csvHeaders.map((header) => (
                  <tr key={header}>
                    <td className="fw-500">{header}</td>
                    <td>
                      <Form.Control
                        type="text"
                        value={mapping[header] || ''}
                        onChange={(e) =>
                          setMapping({ ...mapping, [header]: e.target.value })
                        }
                        placeholder="Field name"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Modal.Body>
        <Modal.Footer className="border-0 py-3">
          <Button
            variant="secondary"
            onClick={() => setShowMappingModal(false)}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleCreateImport}
            disabled={uploading}
            className="d-flex align-items-center"
          >
            {uploading && <Spinner size="sm" className="me-2" />}
            <Upload size={16} className="me-1" />
            Create Import
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Details Modal */}
      <Modal show={showDetailsModal} onHide={() => setShowDetailsModal(false)} centered size="lg">
        <Modal.Header closeButton className="border-0 py-3">
          <Modal.Title className="fw-bold">
            {selectedJob?.name}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="py-4">
          {selectedJob && (
            <>
              <Row className="mb-4">
                <Col md={4}>
                  <small className="text-muted d-block mb-1">Total Records</small>
                  <h6 className="mb-0 fw-bold">{selectedJob.totalRecords.toLocaleString()}</h6>
                </Col>
                <Col md={4}>
                  <small className="text-muted d-block mb-1">Progress</small>
                  <h6 className="mb-0 fw-bold">{selectedJob.progress}%</h6>
                </Col>
                <Col md={4}>
                  <small className="text-muted d-block mb-1">Status</small>
                  <div>{getStatusBadge(selectedJob.status)}</div>
                </Col>
              </Row>

              <div className="mb-4">
                <ProgressBar 
                  now={selectedJob.progress} 
                  label={`${selectedJob.progress}%`}
                  style={{ height: '25px' }}
                />
              </div>

              <h6 className="mb-3 fw-bold">Import Records ({importRecords.length})</h6>
              <div className="table-responsive" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                <Table size="sm" hover>
                  <thead className="bg-light">
                    <tr>
                      <th>Row</th>
                      <th>Status</th>
                      <th>Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importRecords.slice(0, 20).map((record) => (
                      <tr key={record.id}>
                        <td>{record.rowNumber}</td>
                        <td>{getRecordStatusBadge(record.status)}</td>
                        <td className="small text-danger">{record.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Modal.Body>
      </Modal>
    </>
  )
}

export default BulkImportSettings
