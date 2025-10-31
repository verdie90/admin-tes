'use client'

import { useState, useEffect } from 'react'
import { Card, Button, Form, Modal, Table, Badge, Spinner, Alert } from 'react-bootstrap'
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  Lock,
  Shield,
  AlertTriangle,
  Search,
  Settings,
  BarChart3,
} from 'lucide-react'
import { toast } from 'react-toastify'
import PageTitle from '@/components/PageTitle'

interface PermissionData {
  id?: string
  name: string
  code: string
  description: string
  category: 'user' | 'role' | 'permission' | 'settings' | 'reports' | 'system'
  icon?: string
  isActive: boolean
  assignedRoles: string[]
  metadata?: {
    module: string
    feature: string
    riskLevel: 'low' | 'medium' | 'high'
  }
}

interface PermissionStats {
  totalPermissions: number
  activePermissions: number
  inactivePermissions: number
  byCategory: Record<string, number>
  byRiskLevel: Record<string, number>
}

interface Role {
  id: string
  name: string
}

const CATEGORIES = [
  { value: 'user', label: 'User Management', color: '#007bff' },
  { value: 'role', label: 'Role Management', color: '#17a2b8' },
  { value: 'permission', label: 'Permission Management', color: '#20c997' },
  { value: 'settings', label: 'Settings', color: '#ffc107' },
  { value: 'reports', label: 'Reports', color: '#28a745' },
  { value: 'system', label: 'System', color: '#dc3545' },
]

const RISK_LEVELS = [
  { value: 'low', label: 'Low', color: '#28a745' },
  { value: 'medium', label: 'Medium', color: '#ffc107' },
  { value: 'high', label: 'High', color: '#dc3545' },
]

export default function PermissionSettingsPage() {
  const [permissions, setPermissions] = useState<PermissionData[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [stats, setStats] = useState<PermissionStats | null>(null)
  const [formData, setFormData] = useState<Partial<PermissionData>>({})
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [riskFilter, setRiskFilter] = useState<string>('')

  // Fetch permissions
  const fetchPermissions = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/permissions')
      const result = await response.json()

      if (result.success) {
        setPermissions(Array.isArray(result.data) ? result.data : [])
      } else {
        setError(result.message || 'Failed to fetch permissions')
      }
    } catch (err) {
      setError('Error fetching permissions')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Fetch statistics
  const fetchStats = async () => {
    try {
      const response = await fetch('/api/permissions?stats=true')
      const result = await response.json()

      if (result.success) {
        setStats(result.data as PermissionStats)
      }
    } catch (err) {
      console.error('Error fetching stats:', err)
    }
  }

  // Fetch roles
  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/roles')
      const result = await response.json()

      if (result.success && Array.isArray(result.data)) {
        setRoles(result.data.map((r: any) => ({ id: r.id, name: r.name })))
      }
    } catch (err) {
      console.error('Error fetching roles:', err)
    }
  }

  useEffect(() => {
    fetchPermissions()
    fetchStats()
    fetchRoles()
  }, [])

  // Add new permission
  const handleAddPermission = () => {
    setEditingId(null)
    setFormData({
      name: '',
      code: '',
      description: '',
      category: 'user',
      isActive: true,
      assignedRoles: [],
    })
    setShowModal(true)
  }

  // Edit permission
  const handleEditPermission = (permission: PermissionData) => {
    setEditingId(permission.id || null)
    setFormData(permission)
    setShowModal(true)
  }

  // Save permission
  const handleSavePermission = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || !formData.code || !formData.description) {
      setError('All fields are required')
      return
    }

    setSaving(true)
    setError('')

    try {
      const response = await fetch('/api/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: editingId ? 'update' : 'create',
          id: editingId,
          permissionData: formData,
        }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success(editingId ? 'Permission updated!' : 'Permission created!')
        setShowModal(false)
        fetchPermissions()
        fetchStats()
      } else {
        toast.error(result.error || result.message)
        setError(result.error || result.message)
      }
    } catch (err) {
      toast.error('Error saving permission')
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  // Delete permission
  const handleDeletePermission = (id: string) => {
    setDeleteTarget(id)
    setShowDeleteConfirm(true)
  }

  // Confirm delete
  const confirmDelete = async () => {
    if (!deleteTarget) return

    setSaving(true)

    try {
      const response = await fetch('/api/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id: deleteTarget,
        }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Permission deleted!')
        fetchPermissions()
        fetchStats()
      } else {
        toast.error(result.error || result.message)
      }
    } catch (err) {
      toast.error('Error deleting permission')
      console.error(err)
    } finally {
      setSaving(false)
      setShowDeleteConfirm(false)
      setDeleteTarget(null)
    }
  }

  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<any>) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  // Filter permissions
  const filteredPermissions = permissions.filter((perm) => {
    const matchesSearch =
      perm.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      perm.code.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = !categoryFilter || perm.category === categoryFilter
    const matchesRisk =
      !riskFilter || perm.metadata?.riskLevel === riskFilter

    return matchesSearch && matchesCategory && matchesRisk
  })

  // Get category color
  const getCategoryColor = (category: string) => {
    const cat = CATEGORIES.find((c) => c.value === category)
    return cat?.color || '#6c757d'
  }

  // Get category label
  const getCategoryLabel = (category: string) => {
    const cat = CATEGORIES.find((c) => c.value === category)
    return cat?.label || category
  }

  // Get risk level color
  const getRiskLevelColor = (level: string) => {
    const risk = RISK_LEVELS.find((r) => r.value === level)
    return risk?.color || '#6c757d'
  }

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '400px' }}>
        <Spinner animation="border" />
      </div>
    )
  }

  return (
    <div>
      <PageTitle title="Permission Settings" />

      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible>
          {error}
        </Alert>
      )}

      {/* Statistics Cards */}
      {stats && (
        <div className="row mb-4">
          <div className="col-md-3">
            <Card>
              <Card.Body className="text-center">
                <div className="display-4 fw-bold">{stats.totalPermissions}</div>
                <div className="text-muted">Total Permissions</div>
              </Card.Body>
            </Card>
          </div>
          <div className="col-md-3">
            <Card>
              <Card.Body className="text-center">
                <div className="display-4 fw-bold text-success">{stats.activePermissions}</div>
                <div className="text-muted">Active</div>
              </Card.Body>
            </Card>
          </div>
          <div className="col-md-3">
            <Card>
              <Card.Body className="text-center">
                <div className="display-4 fw-bold text-danger">
                  {stats.byRiskLevel['high'] || 0}
                </div>
                <div className="text-muted">High Risk</div>
              </Card.Body>
            </Card>
          </div>
          <div className="col-md-3">
            <Card>
              <Card.Body className="text-center">
                <div className="display-4 fw-bold text-primary">
                  {Object.keys(stats.byCategory).length}
                </div>
                <div className="text-muted">Categories</div>
              </Card.Body>
            </Card>
          </div>
        </div>
      )}

      {/* Permissions Table */}
      <Card>
        <Card.Header className="bg-light">
          <div className="row align-items-center">
            <div className="col">
              <h5 className="mb-0">Permissions</h5>
            </div>
            <div className="col-auto">
              <Button variant="primary" size="sm" onClick={handleAddPermission}>
                <Plus size={18} className="me-2" />
                Add Permission
              </Button>
            </div>
          </div>
        </Card.Header>

        <Card.Body>
          {/* Filters */}
          <div className="row mb-3">
            <div className="col-md-4">
              <Form.Group>
                <Form.Control
                  placeholder="Search permissions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </Form.Group>
            </div>
            <div className="col-md-4">
              <Form.Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </Form.Select>
            </div>
            <div className="col-md-4">
              <Form.Select
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
              >
                <option value="">All Risk Levels</option>
                {RISK_LEVELS.map((risk) => (
                  <option key={risk.value} value={risk.value}>
                    {risk.label}
                  </option>
                ))}
              </Form.Select>
            </div>
          </div>

          {/* Permissions Table */}
          {filteredPermissions.length > 0 ? (
            <div className="table-responsive">
              <Table hover>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Code</th>
                    <th>Category</th>
                    <th>Risk Level</th>
                    <th>Status</th>
                    <th>Assigned Roles</th>
                    <th className="text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPermissions.map((permission) => (
                    <tr key={permission.id}>
                      <td>
                        <strong>{permission.name}</strong>
                        <div className="small text-muted">{permission.description}</div>
                      </td>
                      <td>
                        <code>{permission.code}</code>
                      </td>
                      <td>
                        <Badge
                          style={{
                            backgroundColor: getCategoryColor(permission.category),
                          }}
                        >
                          {getCategoryLabel(permission.category)}
                        </Badge>
                      </td>
                      <td>
                        <Badge
                          style={{
                            backgroundColor: getRiskLevelColor(
                              permission.metadata?.riskLevel || 'low'
                            ),
                          }}
                        >
                          {permission.metadata?.riskLevel || 'low'}
                        </Badge>
                      </td>
                      <td>
                        {permission.isActive ? (
                          <Badge bg="success">Active</Badge>
                        ) : (
                          <Badge bg="secondary">Inactive</Badge>
                        )}
                      </td>
                      <td>
                        <small>{permission.assignedRoles.length} role(s)</small>
                      </td>
                      <td className="text-center">
                        <Button
                          variant="outline-primary"
                          size="sm"
                          onClick={() => handleEditPermission(permission)}
                          className="me-2"
                        >
                          <Edit2 size={16} />
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleDeletePermission(permission.id || '')}
                          disabled={permission.code.startsWith('system.')}
                        >
                          <Trash2 size={16} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-5">
              <Lock size={48} className="text-muted mb-3" />
              <p className="text-muted">No permissions found</p>
              <Button variant="primary" onClick={handleAddPermission}>
                Create First Permission
              </Button>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Add/Edit Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            {editingId ? 'Edit Permission' : 'Add New Permission'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSavePermission}>
            <Form.Group className="mb-3">
              <Form.Label>Permission Name *</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name || ''}
                onChange={handleInputChange}
                placeholder="e.g., View Users"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Permission Code *</Form.Label>
              <Form.Control
                type="text"
                name="code"
                value={formData.code || ''}
                onChange={handleInputChange}
                placeholder="e.g., users.read"
                pattern="^[a-z_]+\.[a-z_]+$"
                title="Format: module.action (lowercase with underscore)"
                required
              />
              <Form.Text className="text-muted">
                Format: module.action (lowercase with underscore)
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Description *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={formData.description || ''}
                onChange={handleInputChange}
                placeholder="Describe this permission"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Category *</Form.Label>
              <Form.Select
                name="category"
                value={formData.category || 'user'}
                onChange={handleInputChange}
                required
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Risk Level</Form.Label>
              <Form.Select
                name="riskLevel"
                value={formData.metadata?.riskLevel || 'low'}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    metadata: {
                      module: prev.metadata?.module || '',
                      feature: prev.metadata?.feature || '',
                      riskLevel: e.target.value as 'low' | 'medium' | 'high',
                    },
                  }))
                }
              >
                {RISK_LEVELS.map((risk) => (
                  <option key={risk.value} value={risk.value}>
                    {risk.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Check
                type="checkbox"
                name="isActive"
                label="Active"
                checked={formData.isActive || false}
                onChange={handleInputChange}
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSavePermission}
            disabled={saving}
          >
            {saving ? <Spinner animation="border" size="sm" /> : 'Save'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteConfirm} onHide={() => setShowDeleteConfirm(false)}>
        <Modal.Header closeButton className="border-danger">
          <Modal.Title className="text-danger">
            <AlertTriangle className="me-2" />
            Confirm Delete
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>
            Are you sure you want to delete this permission? This action cannot be undone.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => setShowDeleteConfirm(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={confirmDelete}
            disabled={saving}
          >
            {saving ? <Spinner animation="border" size="sm" /> : 'Delete'}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}
