'use client'
import PageTitle from '@/components/PageTitle'
import { Card, Col, Row, Button, Form, Alert, ProgressBar, Table, Spinner, Badge } from 'react-bootstrap'
import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { Download, RotateCcw, Trash2, CheckCircle, AlertCircle, Clock } from 'lucide-react'

interface Backup {
  id: string
  name: string
  description?: string
  createdAt: string
  createdBy: string
  size: number
  status: 'pending' | 'in-progress' | 'completed' | 'failed'
  type: 'manual' | 'scheduled'
  collections: Array<{ name: string; documentCount: number; size: number }>
  duration: number
}

interface BackupSchedule {
  id: string
  enabled: boolean
  frequency: 'daily' | 'weekly' | 'monthly'
  time: string
  retentionDays: number
  retentionCount: number
  lastRunAt?: string
  nextRunAt?: string
}

interface StorageInfo {
  totalSize: number
  usedSize: number
  availableSize: number
  backupCount: number
  oldestBackup?: string
  newestBackup?: string
}

const BackupRestoreSettings = () => {
  const [showBackupForm, setShowBackupForm] = useState(false)
  const [showRestoreForm, setShowRestoreForm] = useState(false)
  const [backups, setBackups] = useState<Backup[]>([])
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null)
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [selectedBackup, setSelectedBackup] = useState('')
  const [backupName, setBackupName] = useState('')
  const [backupDescription, setBackupDescription] = useState('')
  const [includeFiles, setIncludeFiles] = useState(true)
  const [includeLogs, setIncludeLogs] = useState(false)
  const [compressed, setCompressed] = useState(true)

  // Load data
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      const [backupsRes, scheduleRes, storageRes] = await Promise.all([
        fetch('/api/backup-restore?action=list&limit=50'),
        fetch('/api/backup-restore?action=schedule'),
        fetch('/api/backup-restore?action=storage'),
      ])

      if (backupsRes.ok) {
        const backupsData = await backupsRes.json()
        setBackups(backupsData.data || [])
      }

      if (scheduleRes.ok) {
        const scheduleData = await scheduleRes.json()
        setSchedule(scheduleData.data)
      }

      if (storageRes.ok) {
        const storageData = await storageRes.json()
        setStorageInfo(storageData.data)
      }
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Failed to load backup data')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!backupName.trim()) {
      toast.error('Please enter a backup name')
      return
    }

    try {
      setCreating(true)
      const response = await fetch('/api/backup-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          backupName,
          userId: 'current-user',
          description: backupDescription,
          includeFiles,
          includeLogs,
          compressed,
        }),
      })

      const data = await response.json()
      if (response.ok) {
        toast.success(`Backup "${backupName}" created successfully`)
        setBackupName('')
        setBackupDescription('')
        setShowBackupForm(false)
        loadData()
      } else {
        toast.error(data.error || 'Failed to create backup')
      }
    } catch (error) {
      console.error('Error creating backup:', error)
      toast.error('Failed to create backup')
    } finally {
      setCreating(false)
    }
  }

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBackup) {
      toast.error('Please select a backup')
      return
    }

    try {
      setRestoring(true)
      const response = await fetch('/api/backup-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'restore',
          backupId: selectedBackup,
          userId: 'current-user',
          mergeMode: false,
        }),
      })

      const data = await response.json()
      if (response.ok) {
        toast.success('Backup restored successfully')
        setShowRestoreForm(false)
        loadData()
      } else {
        toast.error(data.error || 'Failed to restore backup')
      }
    } catch (error) {
      console.error('Error restoring backup:', error)
      toast.error('Failed to restore backup')
    } finally {
      setRestoring(false)
    }
  }

  const handleDeleteBackup = async (backupId: string) => {
    if (!confirm('Are you sure you want to delete this backup?')) {
      return
    }

    try {
      const response = await fetch('/api/backup-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          backupId,
        }),
      })

      const data = await response.json()
      if (response.ok) {
        toast.success('Backup deleted successfully')
        loadData()
      } else {
        toast.error(data.error || 'Failed to delete backup')
      }
    } catch (error) {
      console.error('Error deleting backup:', error)
      toast.error('Failed to delete backup')
    }
  }

  const handleDownload = (backupId: string, backupName: string) => {
    toast.info('Download functionality coming soon')
  }

  const handleSaveSchedule = async () => {
    if (!schedule) return

    try {
      const response = await fetch('/api/backup-restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'schedule',
          userId: 'current-user',
          ...schedule,
        }),
      })

      const data = await response.json()
      if (response.ok) {
        toast.success('Backup schedule updated successfully')
        setSchedule(data.data)
      } else {
        toast.error(data.error || 'Failed to update schedule')
      }
    } catch (error) {
      console.error('Error updating schedule:', error)
      toast.error('Failed to update schedule')
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge bg="success">Completed</Badge>
      case 'failed':
        return <Badge bg="danger">Failed</Badge>
      case 'in-progress':
        return <Badge bg="warning">In Progress</Badge>
      default:
        return <Badge bg="secondary">{status}</Badge>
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

  return (
    <>
      <PageTitle title="Backup/Restore" subTitle="Manage database backups and restore points" />
      <Row>
        <Col lg={8}>
          <Card className="mb-4">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Backup Management</h5>
            </Card.Header>
            <Card.Body>
              <Alert variant="info">
                <strong>Note:</strong> Backups are automatically created daily. You can manually create backups or schedule them.
              </Alert>

              <div className="d-flex gap-2 mb-4 flex-wrap">
                <Button
                  variant="primary"
                  disabled={creating || loading}
                  onClick={() => setShowBackupForm(!showBackupForm)}
                >
                  {creating ? <Spinner size="sm" className="me-2" /> : null}
                  {showBackupForm ? 'Cancel' : 'Create Backup'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={restoring || loading}
                  onClick={() => setShowRestoreForm(!showRestoreForm)}
                >
                  {restoring ? <Spinner size="sm" className="me-2" /> : null}
                  {showRestoreForm ? 'Cancel' : 'Restore Backup'}
                </Button>
              </div>

              {showBackupForm && (
                <Card className="mb-4 border-primary">
                  <Card.Body>
                    <h6 className="mb-3">Create New Backup</h6>
                    <Form onSubmit={handleCreateBackup}>
                      <Form.Group className="mb-3">
                        <Form.Label>Backup Name *</Form.Label>
                        <Form.Control
                          type="text"
                          placeholder="e.g., backup_production_2025-10-30"
                          value={backupName}
                          onChange={(e) => setBackupName(e.target.value)}
                          disabled={creating}
                        />
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Label>Description</Form.Label>
                        <Form.Control
                          as="textarea"
                          placeholder="Optional backup description"
                          value={backupDescription}
                          onChange={(e) => setBackupDescription(e.target.value)}
                          disabled={creating}
                          rows={2}
                        />
                      </Form.Group>
                      <Form.Group className="mb-3">
                        <Form.Check
                          type="checkbox"
                          label="Include uploaded files"
                          checked={includeFiles}
                          onChange={(e) => setIncludeFiles(e.target.checked)}
                          disabled={creating}
                        />
                        <Form.Check
                          type="checkbox"
                          label="Include logs"
                          checked={includeLogs}
                          onChange={(e) => setIncludeLogs(e.target.checked)}
                          disabled={creating}
                        />
                        <Form.Check
                          type="checkbox"
                          label="Compress backup"
                          checked={compressed}
                          onChange={(e) => setCompressed(e.target.checked)}
                          disabled={creating}
                        />
                      </Form.Group>
                      <div className="d-flex gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          type="submit"
                          disabled={creating}
                        >
                          {creating ? <Spinner size="sm" className="me-2" /> : null}
                          Start Backup
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setShowBackupForm(false)}
                          disabled={creating}
                        >
                          Cancel
                        </Button>
                      </div>
                    </Form>
                  </Card.Body>
                </Card>
              )}

              {showRestoreForm && (
                <Card className="mb-4 border-danger">
                  <Card.Body>
                    <h6 className="mb-3">Restore from Backup</h6>
                    <Alert variant="warning">
                      <AlertCircle size={16} className="me-2 d-inline" />
                      <strong>Warning:</strong> Restoring a backup will overwrite all current data. This action cannot be undone!
                    </Alert>
                    <Form onSubmit={handleRestore}>
                      <Form.Group className="mb-3">
                        <Form.Label>Select Backup *</Form.Label>
                        <Form.Select
                          value={selectedBackup}
                          onChange={(e) => setSelectedBackup(e.target.value)}
                          disabled={restoring || loading}
                        >
                          <option>-- Select backup --</option>
                          {backups
                            .filter((b) => b.status === 'completed')
                            .map((backup) => (
                              <option key={backup.id} value={backup.id}>
                                {backup.name} ({formatBytes(backup.size)}) - {formatDate(backup.createdAt)}
                              </option>
                            ))}
                        </Form.Select>
                      </Form.Group>
                      <div className="d-flex gap-2">
                        <Button
                          variant="danger"
                          size="sm"
                          type="submit"
                          disabled={!selectedBackup || restoring}
                        >
                          {restoring ? <Spinner size="sm" className="me-2" /> : null}
                          Restore Now
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setShowRestoreForm(false)}
                          disabled={restoring}
                        >
                          Cancel
                        </Button>
                      </div>
                    </Form>
                  </Card.Body>
                </Card>
              )}

              <h6 className="mb-3">
                {loading ? (
                  <>
                    <Spinner size="sm" className="me-2" />
                    Loading backups...
                  </>
                ) : (
                  `Recent Backups (${backups.length})`
                )}
              </h6>
              <div className="table-responsive">
                <Table striped bordered className="mb-0">
                  <thead>
                    <tr>
                      <th>Backup Name</th>
                      <th>Size</th>
                      <th>Created</th>
                      <th>Status</th>
                      <th>Collections</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {backups.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-muted py-4">
                          No backups found
                        </td>
                      </tr>
                    ) : (
                      backups.map((backup) => (
                        <tr key={backup.id}>
                          <td className="fw-500">{backup.name}</td>
                          <td>{formatBytes(backup.size)}</td>
                          <td>{formatDate(backup.createdAt)}</td>
                          <td>{getStatusBadge(backup.status)}</td>
                          <td className="small text-muted">{backup.collections.length} collections</td>
                          <td>
                            <Button
                              variant="link"
                              size="sm"
                              className="btn-sm p-0 me-2"
                              onClick={() => handleDownload(backup.id, backup.name)}
                              title="Download backup"
                            >
                              <Download size={16} />
                            </Button>
                            <Button
                              variant="link"
                              size="sm"
                              className="btn-sm p-0 me-2"
                              onClick={() => setSelectedBackup(backup.id)}
                              title="Restore backup"
                            >
                              <RotateCcw size={16} />
                            </Button>
                            <Button
                              variant="link"
                              size="sm"
                              className="btn-sm p-0 text-danger"
                              onClick={() => handleDeleteBackup(backup.id)}
                              title="Delete backup"
                            >
                              <Trash2 size={16} />
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="mb-3">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Storage Usage</h5>
            </Card.Header>
            <Card.Body>
              {storageInfo ? (
                <>
                  <div className="mb-3">
                    <div className="d-flex justify-content-between mb-2">
                      <small>Used</small>
                      <small className="text-muted">
                        {formatBytes(storageInfo.usedSize)} / {formatBytes(storageInfo.usedSize + storageInfo.availableSize)}
                      </small>
                    </div>
                    <ProgressBar
                      now={(storageInfo.usedSize / (storageInfo.usedSize + storageInfo.availableSize)) * 100}
                      label={`${Math.round((storageInfo.usedSize / (storageInfo.usedSize + storageInfo.availableSize)) * 100)}%`}
                    />
                  </div>
                  <p className="text-muted small mb-0">
                    {formatBytes(storageInfo.availableSize)} available
                  </p>
                  <p className="text-muted small">
                    {storageInfo.backupCount} backup(s)
                  </p>
                </>
              ) : (
                <Spinner size="sm" className="me-2" />
              )}
            </Card.Body>
          </Card>

          <Card className="mb-3">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Backup Schedule</h5>
            </Card.Header>
            <Card.Body>
              {schedule ? (
                <>
                  <Form.Group className="mb-3">
                    <Form.Label className="small">Enable Auto Backup</Form.Label>
                    <Form.Check
                      type="switch"
                      checked={schedule.enabled}
                      onChange={(e) => setSchedule({ ...schedule, enabled: e.target.checked })}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="small">Frequency</Form.Label>
                    <Form.Select
                      size="sm"
                      value={schedule.frequency}
                      onChange={(e) =>
                        setSchedule({
                          ...schedule,
                          frequency: e.target.value as 'daily' | 'weekly' | 'monthly',
                        })
                      }
                      disabled={!schedule.enabled}
                    >
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </Form.Select>
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="small">Backup Time</Form.Label>
                    <Form.Control
                      type="time"
                      size="sm"
                      value={schedule.time}
                      onChange={(e) => setSchedule({ ...schedule, time: e.target.value })}
                      disabled={!schedule.enabled}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="small">Retain Backups (Days)</Form.Label>
                    <Form.Control
                      type="number"
                      size="sm"
                      value={schedule.retentionDays}
                      onChange={(e) =>
                        setSchedule({ ...schedule, retentionDays: parseInt(e.target.value) })
                      }
                      min="7"
                      max="365"
                      disabled={!schedule.enabled}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="small">Keep Last N Backups</Form.Label>
                    <Form.Control
                      type="number"
                      size="sm"
                      value={schedule.retentionCount}
                      onChange={(e) =>
                        setSchedule({ ...schedule, retentionCount: parseInt(e.target.value) })
                      }
                      min="3"
                      max="50"
                      disabled={!schedule.enabled}
                    />
                  </Form.Group>

                  <Button
                    variant="primary"
                    className="w-100"
                    size="sm"
                    onClick={handleSaveSchedule}
                  >
                    Save Schedule
                  </Button>
                </>
              ) : (
                <Spinner size="sm" className="me-2" />
              )}
            </Card.Body>
          </Card>

          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">Last Backup</h5>
            </Card.Header>
            <Card.Body>
              {backups.length > 0 ? (
                <>
                  <div className="mb-2">
                    <p className="text-muted small mb-1">
                      <Clock size={14} className="d-inline me-1" />
                      Time
                    </p>
                    <h6>{formatDate(backups[0].createdAt)}</h6>
                  </div>
                  <div className="mb-2">
                    <p className="text-muted small mb-1">Duration</p>
                    <h6>{Math.round(backups[0].duration / 1000)} seconds</h6>
                  </div>
                  <div>
                    <p className="text-muted small mb-1">Status</p>
                    {getStatusBadge(backups[0].status)}
                  </div>
                </>
              ) : (
                <p className="text-muted small">No backups yet</p>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  )
}

export default BackupRestoreSettings
