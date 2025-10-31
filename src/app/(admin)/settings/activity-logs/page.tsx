'use client'
import { useState, useEffect } from 'react'
import PageTitle from '@/components/PageTitle'
import Spinner from '@/components/Spinner'
import { Card, Col, Row, Button, Table, Badge, Form, Modal, Alert } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { ActivityLog, ActivityStats } from '@/lib/firestore/activityService'
import { Search, Download, Trash2, Eye, BarChart3, Calendar } from 'lucide-react'

interface SortConfig {
  key: keyof ActivityLog | null
  direction: 'asc' | 'desc'
}

const ActivityLogs = () => {
  // ============= STATE =============
  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [stats, setStats] = useState<ActivityStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<ActivityLog | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [actionFilter, setActionFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: null, direction: 'asc' })

  // ============= EFFECTS =============

  useEffect(() => {
    fetchActivities()
    fetchStats()
  }, [])

  // ============= FETCH FUNCTIONS =============

  const fetchActivities = async () => {
    try {
      setLoading(true)
      setError('')
      const response = await fetch('/api/activity?action=get&limit=100')
      const data = await response.json()

      if (data.success) {
        setActivities(data.data?.activities || [])
      } else {
        setError(data.error || 'Failed to fetch activities')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch activities')
      console.error('Error fetching activities:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/activity?action=stats&days=30')
      const data = await response.json()

      if (data.success) {
        setStats(data.data)
      }
    } catch (err) {
      console.error('Error fetching stats:', err)
    }
  }

  // ============= FILTER & SORT FUNCTIONS =============

  const filteredAndSortedActivities = (): ActivityLog[] => {
    let filtered = [...activities]

    // Apply search filter
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (activity) =>
          activity.userName.toLowerCase().includes(searchLower) ||
          activity.userEmail.toLowerCase().includes(searchLower) ||
          activity.description.toLowerCase().includes(searchLower)
      )
    }

    // Apply action filter
    if (actionFilter !== 'all') {
      filtered = filtered.filter((activity) => activity.action === actionFilter)
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter((activity) => activity.status === statusFilter)
    }

    // Apply sorting
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const aValue = a[sortConfig.key as keyof ActivityLog]
        const bValue = b[sortConfig.key as keyof ActivityLog]

        if (typeof aValue === 'string' && typeof bValue === 'string') {
          const comparison = aValue.localeCompare(bValue)
          return sortConfig.direction === 'asc' ? comparison : -comparison
        }

        if (aValue instanceof Date && bValue instanceof Date) {
          const comparison = aValue.getTime() - bValue.getTime()
          return sortConfig.direction === 'asc' ? comparison : -comparison
        }

        return 0
      })
    }

    return filtered
  }

  const handleSort = (key: keyof ActivityLog) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  // ============= ACTION FUNCTIONS =============

  const handleViewDetails = (activity: ActivityLog) => {
    setSelectedActivity(activity)
    setShowDetailModal(true)
  }

  const handleExport = async () => {
    try {
      setExporting(true)
      const response = await fetch('/api/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'export', filters: {} }),
      })

      const data = await response.json()
      if (data.success) {
        // Create blob and download
        const blob = new Blob([data.data], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `activities-${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
        toast.success('Activities exported successfully')
      } else {
        toast.error(data.error || 'Failed to export activities')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export activities')
      console.error('Error exporting activities:', err)
    } finally {
      setExporting(false)
    }
  }

  // ============= RENDER FUNCTIONS =============

  const displayedActivities = filteredAndSortedActivities()

  const getActionBadge = (action: ActivityLog['action']) => {
    const variants: Record<ActivityLog['action'], string> = {
      login: 'info',
      logout: 'secondary',
      create: 'success',
      edit: 'warning',
      delete: 'danger',
      export: 'primary',
      import: 'primary',
      password_reset: 'warning',
      status_change: 'info',
      bulk_operation: 'warning',
    }
    return variants[action] || 'secondary'
  }

  const getStatusBadge = (status: ActivityLog['status']) => {
    return status === 'success' ? 'success' : 'danger'
  }

  const getResourceBadge = (resource: ActivityLog['resource']) => {
    const variants: Record<ActivityLog['resource'], string> = {
      user: 'info',
      role: 'warning',
      permission: 'danger',
      language: 'primary',
      setting: 'secondary',
      profile: 'dark',
    }
    return variants[resource] || 'secondary'
  }

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '400px' }}>
        <Spinner />
      </div>
    )
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <PageTitle title="Activity Logs" subTitle="User actions and system events" />
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* Statistics Cards */}
      {stats && (
        <Row className="mb-4">
          <Col md={3}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <p className="text-muted mb-1">Total Activities</p>
                    <h3 className="mb-0">{stats.totalActivities}</h3>
                  </div>
                  <BarChart3 size={32} className="text-primary opacity-50" />
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <p className="text-muted mb-1">Success Rate</p>
                    <h3 className="mb-0">{stats.totalActivities > 0 ? Math.round((stats.successCount / stats.totalActivities) * 100) : 0}%</h3>
                  </div>
                  <div className="text-success opacity-50" style={{ fontSize: '32px' }}>✓</div>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <p className="text-muted mb-1">Failed Activities</p>
                    <h3 className="mb-0">{stats.failedCount}</h3>
                  </div>
                  <div className="text-danger opacity-50" style={{ fontSize: '32px' }}>✕</div>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <p className="text-muted mb-1">Active Users</p>
                    <h3 className="mb-0">{stats.uniqueUsers}</h3>
                  </div>
                  <div className="text-info opacity-50" style={{ fontSize: '32px' }}>👥</div>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      {/* Controls */}
      <Card className="border-0 shadow-sm mb-4">
        <Card.Body>
          <Row className="align-items-end g-3">
            <Col md={3}>
              <Form.Group>
                <Form.Label className="mb-2">Search</Form.Label>
                <div className="input-group">
                  <span className="input-group-text border-0 bg-light">
                    <Search size={18} className="text-muted" />
                  </span>
                  <Form.Control
                    placeholder="Search by user or description..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="border-0 bg-light"
                  />
                </div>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="mb-2">Action</Form.Label>
                <Form.Select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="bg-light border-0">
                  <option value="all">All Actions</option>
                  <option value="login">Login</option>
                  <option value="logout">Logout</option>
                  <option value="create">Create</option>
                  <option value="edit">Edit</option>
                  <option value="delete">Delete</option>
                  <option value="export">Export</option>
                  <option value="import">Import</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="mb-2">Status</Form.Label>
                <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-light border-0">
                  <option value="all">All Status</option>
                  <option value="success">Success</option>
                  <option value="failed">Failed</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Button variant="outline-primary" className="w-100" onClick={handleExport} disabled={exporting}>
                {exporting ? <Spinner className="me-2" /> : <Download size={18} className="me-2" />}
                Export
              </Button>
            </Col>
            <Col md={3}>
              <Button variant="outline-secondary" className="w-100" onClick={fetchActivities}>
                🔄 Refresh
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Activities Table */}
      <Card className="border-0 shadow-sm">
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0">
              <thead className="bg-light border-bottom">
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('createdAt')}>
                    Date/Time {sortConfig.key === 'createdAt' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('userName')}>
                    User {sortConfig.key === 'userName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Status</th>
                  <th style={{ cursor: 'pointer' }} onClick={() => handleSort('description')}>
                    Description {sortConfig.key === 'description' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                  </th>
                  <th>Duration</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedActivities.length > 0 ? (
                  displayedActivities.map((activity) => (
                    <tr key={activity.id}>
                      <td>
                        <small className="text-muted">
                          {activity.createdAt.toLocaleDateString()}
                          <br />
                          {activity.createdAt.toLocaleTimeString()}
                        </small>
                      </td>
                      <td>
                        <div>
                          <strong>{activity.userName}</strong>
                          <br />
                          <small className="text-muted">{activity.userEmail}</small>
                        </div>
                      </td>
                      <td>
                        <Badge bg={getActionBadge(activity.action)}>{activity.action}</Badge>
                      </td>
                      <td>
                        <Badge bg={getResourceBadge(activity.resource)}>{activity.resource}</Badge>
                      </td>
                      <td>
                        <Badge bg={getStatusBadge(activity.status)}>{activity.status}</Badge>
                      </td>
                      <td>
                        <small>{activity.description}</small>
                      </td>
                      <td>
                        <small className="text-muted">{activity.duration ? `${activity.duration}ms` : '-'}</small>
                      </td>
                      <td>
                        <Button
                          variant="sm"
                          className="btn-sm"
                          onClick={() => handleViewDetails(activity)}
                          title="View Details"
                        >
                          <Eye size={16} />
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center py-4 text-muted">
                      No activities found
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </Card.Body>
      </Card>

      {/* Activity Detail Modal */}
      <Modal show={showDetailModal} onHide={() => setShowDetailModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Activity Details</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedActivity && (
            <div>
              <div className="mb-3">
                <strong>Timestamp:</strong>
                <br />
                {selectedActivity.createdAt.toString()}
              </div>

              <div className="mb-3">
                <strong>User:</strong>
                <br />
                {selectedActivity.userName} ({selectedActivity.userEmail})
              </div>

              <div className="mb-3">
                <strong>Action:</strong>
                <br />
                <Badge bg={getActionBadge(selectedActivity.action)}>{selectedActivity.action}</Badge>
              </div>

              <div className="mb-3">
                <strong>Resource:</strong>
                <br />
                <Badge bg={getResourceBadge(selectedActivity.resource)}>{selectedActivity.resource}</Badge>
                {selectedActivity.resourceName && ` - ${selectedActivity.resourceName}`}
              </div>

              <div className="mb-3">
                <strong>Status:</strong>
                <br />
                <Badge bg={getStatusBadge(selectedActivity.status)}>{selectedActivity.status}</Badge>
              </div>

              <div className="mb-3">
                <strong>Description:</strong>
                <br />
                {selectedActivity.description}
              </div>

              {selectedActivity.ipAddress && (
                <div className="mb-3">
                  <strong>IP Address:</strong>
                  <br />
                  {selectedActivity.ipAddress}
                </div>
              )}

              {selectedActivity.deviceInfo && (
                <div className="mb-3">
                  <strong>Device:</strong>
                  <br />
                  {selectedActivity.deviceInfo}
                </div>
              )}

              {selectedActivity.duration && (
                <div className="mb-3">
                  <strong>Duration:</strong>
                  <br />
                  {selectedActivity.duration}ms
                </div>
              )}

              {selectedActivity.errorMessage && (
                <Alert variant="danger">
                  <strong>Error:</strong>
                  <br />
                  {selectedActivity.errorMessage}
                </Alert>
              )}

              {selectedActivity.changes && (
                <div className="mb-3">
                  <strong>Changes:</strong>
                  <br />
                  <pre className="bg-light p-2 rounded" style={{ fontSize: '12px' }}>
                    {JSON.stringify(selectedActivity.changes, null, 2)}
                  </pre>
                </div>
              )}

              {selectedActivity.metadata && (
                <div className="mb-3">
                  <strong>Metadata:</strong>
                  <br />
                  <pre className="bg-light p-2 rounded" style={{ fontSize: '12px' }}>
                    {JSON.stringify(selectedActivity.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDetailModal(false)}>
            Close
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default ActivityLogs
