'use client'
import { useState, useEffect, useCallback } from 'react'
import PageTitle from '@/components/PageTitle'
import Spinner from '@/components/Spinner'
import { Card, Col, Row, Button, Table, Badge, Form, Modal, Alert, Pagination, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { Search, Plus, Edit2, Trash2, BarChart3, Shield } from 'lucide-react'
import { Role } from '@/lib/firestore/roleService'

interface Permission {
  id: string
  name: string
  code: string
  category: string
  metadata?: {
    riskLevel: 'low' | 'medium' | 'high'
  }
}

interface RoleStatistics {
  totalRoles: number
  activeRoles: number
  inactiveRoles: number
  totalUsers: number
  systemRoles: number
  customRoles: number
  avgUsersPerRole: number
}

const RoleSettings = () => {
  // ============= STATE =============
  const [roles, setRoles] = useState<Role[]>([])
  const [filteredRoles, setFilteredRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteRoleId, setDeleteRoleId] = useState<string | null>(null)
  const [statistics, setStatistics] = useState<RoleStatistics | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [validationErrors, setValidationErrors] = useState<string[]>([])

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    status: 'active' as 'active' | 'inactive',
    permissionIds: [] as string[],
  })

  const itemsPerPage = 10

  // ============= EFFECTS =============

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [roles, searchTerm, statusFilter])

  // ============= FETCH FUNCTIONS =============

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      await Promise.all([fetchRoles(), fetchPermissions(), fetchStatistics()])
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to fetch data'
      setError(errorMsg)
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchPermissions = async () => {
    try {
      const response = await fetch('/api/permissions')
      const data = await response.json()
      if (data.success && Array.isArray(data.data)) {
        setPermissions(data.data)
      }
    } catch (err) {
      console.error('Error fetching permissions:', err)
    }
  }

  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/roles')
      const data = await response.json()
      if (data.success) {
        setRoles(data.data || [])
      } else {
        setError(data.error || 'Failed to fetch roles')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch roles')
      console.error('Error fetching roles:', err)
    }
  }

  const fetchStatistics = async () => {
    try {
      const response = await fetch('/api/roles?action=statistics')
      const data = await response.json()
      if (data.success) {
        setStatistics(data.data)
      }
    } catch (err) {
      console.error('Error fetching statistics:', err)
    }
  }

  // ============= FILTER FUNCTIONS =============

  const applyFilters = () => {
    let filtered = roles

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      filtered = filtered.filter(
        (role) =>
          role.name.toLowerCase().includes(term) ||
          role.description.toLowerCase().includes(term)
      )
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter((role) => role.status === statusFilter)
    }

    setFilteredRoles(filtered)
    setCurrentPage(1)
  }

  // ============= VALIDATION =============

  const validateForm = (): boolean => {
    const errors: string[] = []

    if (!formData.name.trim()) {
      errors.push('Role name is required')
    } else if (formData.name.length < 3) {
      errors.push('Role name must be at least 3 characters')
    } else if (formData.name.length > 50) {
      errors.push('Role name must not exceed 50 characters')
    }

    if (!formData.description.trim()) {
      errors.push('Role description is required')
    } else if (formData.description.length < 10) {
      errors.push('Role description must be at least 10 characters')
    } else if (formData.description.length > 500) {
      errors.push('Role description must not exceed 500 characters')
    }

    setValidationErrors(errors)
    return errors.length === 0
  }

  // ============= FORM HANDLERS =============

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handlePermissionChange = (permissionId: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      permissionIds: checked
        ? [...prev.permissionIds, permissionId]
        : prev.permissionIds.filter((id) => id !== permissionId),
    }))
  }

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      status: 'active',
      permissionIds: [],
    })
    setEditingRole(null)
    setValidationErrors([])
  }

  const handleOpenModal = (role?: Role) => {
    if (role) {
      setEditingRole(role)
      setFormData({
        name: role.name,
        description: role.description,
        status: role.status,
        permissionIds: role.permissionIds || [],
      })
    } else {
      resetForm()
    }
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    resetForm()
  }

  // ============= CRUD OPERATIONS =============

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    try {
      setSaving(true)
      const action = editingRole ? 'update' : 'create'
      const payload = {
        action,
        roleData: {
          name: formData.name,
          description: formData.description,
          status: formData.status,
          permissionIds: formData.permissionIds,
        },
        userId: 'current-user',
        ...(editingRole && { roleId: editingRole.id }),
      }

      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        toast.success(`Role ${editingRole ? 'updated' : 'created'} successfully`)
        handleCloseModal()
        await fetchData()
      } else {
        toast.error(data.error || `Failed to ${editingRole ? 'update' : 'create'} role`)
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      toast.error(errorMsg)
      console.error('Error saving role:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteRole = async () => {
    if (!deleteRoleId) return

    try {
      setSaving(true)
      const response = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', roleId: deleteRoleId }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('Role deleted successfully')
        setShowDeleteConfirm(false)
        setDeleteRoleId(null)
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to delete role')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      toast.error(errorMsg)
      console.error('Error deleting role:', err)
    } finally {
      setSaving(false)
    }
  }

  const getRoleColor = (roleName: string) => {
    switch (roleName.toUpperCase()) {
      case 'ADMIN':
        return 'danger'
      case 'MODERATOR':
        return 'warning'
      case 'USER':
        return 'info'
      default:
        return 'secondary'
    }
  }

  const isSystemRole = (roleName: string) => {
    return ['ADMIN', 'MODERATOR', 'USER'].includes(roleName)
  }

  // Pagination
  const paginatedRoles = filteredRoles.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )
  const totalPages = Math.ceil(filteredRoles.length / itemsPerPage)

  // ============= RENDER =============

  if (loading) {
    return (
      <>
        <PageTitle title="Role Settings" subTitle="Manage user roles and permissions" />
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
      <PageTitle title="Role Settings" subTitle="Manage user roles and permissions" />

      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible className="mb-4">
          {error}
        </Alert>
      )}

      {/* Statistics Row */}
      {statistics && (
        <Row className="mb-4">
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100">
              <Card.Body className="d-flex align-items-center">
                <div className="me-3">
                  <Shield size={32} className="text-primary" />
                </div>
                <div>
                  <h6 className="mb-0 text-muted">Total Roles</h6>
                  <h3 className="mb-0">{statistics.totalRoles}</h3>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100">
              <Card.Body className="d-flex align-items-center">
                <div className="me-3">
                  <BarChart3 size={32} className="text-success" />
                </div>
                <div>
                  <h6 className="mb-0 text-muted">Total Users</h6>
                  <h3 className="mb-0">{statistics.totalUsers}</h3>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100">
              <Card.Body>
                <h6 className="mb-2 text-muted">Active / Inactive</h6>
                <div className="d-flex justify-content-between">
                  <span>
                    <Badge bg="success" className="me-2">{statistics.activeRoles}</Badge>
                  </span>
                  <span>
                    <Badge bg="secondary">{statistics.inactiveRoles}</Badge>
                  </span>
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col md={6} lg={3} className="mb-3">
            <Card className="h-100">
              <Card.Body>
                <h6 className="mb-2 text-muted">System / Custom</h6>
                <div className="d-flex justify-content-between">
                  <span>
                    <Badge bg="danger" className="me-2">{statistics.systemRoles}</Badge>
                  </span>
                  <span>
                    <Badge bg="info">{statistics.customRoles}</Badge>
                  </span>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      <Row>
        <Col lg={8}>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center bg-light">
              <h5 className="mb-0">System Roles</h5>
              <Button variant="primary" size="sm" onClick={() => handleOpenModal()}>
                <Plus size={16} className="me-1" />
                Add Role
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
                        placeholder="Search roles by name or description..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </InputGroup>
                  </Col>
                  <Col md={6}>
                    <Form.Select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active Only</option>
                      <option value="inactive">Inactive Only</option>
                    </Form.Select>
                  </Col>
                </Row>
              </div>

              {paginatedRoles.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <p>
                    {roles.length === 0
                      ? 'No roles found. Create your first role to get started.'
                      : 'No matching roles found.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <Table hover className="mb-0">
                      <thead>
                        <tr>
                          <th>Role Name</th>
                          <th>Description</th>
                          <th>Users</th>
                          <th>Permissions</th>
                          <th>Status</th>
                          <th>Type</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedRoles.map((role) => (
                          <tr key={role.id}>
                            <td>
                              <Badge bg={getRoleColor(role.name)}>{role.name}</Badge>
                            </td>
                            <td className="text-truncate" title={role.description}>
                              {role.description}
                            </td>
                            <td>
                              <span className="badge bg-secondary">{role.users || 0}</span>
                            </td>
                            <td>
                              <small className="text-muted">{role.permissionIds?.length || 0} perms</small>
                            </td>
                            <td>
                              <Badge bg={role.status === 'active' ? 'success' : 'secondary'}>
                                {role.status === 'active' ? 'Active' : 'Inactive'}
                              </Badge>
                            </td>
                            <td>
                              <Badge bg={isSystemRole(role.name) ? 'danger' : 'info'}>
                                {isSystemRole(role.name) ? 'System' : 'Custom'}
                              </Badge>
                            </td>
                            <td>
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm text-primary p-0 me-2"
                                onClick={() => handleOpenModal(role)}
                                title="Edit"
                              >
                                <Edit2 size={16} />
                              </Button>
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm text-danger p-0"
                                onClick={() => {
                                  setDeleteRoleId(role.id || null)
                                  setShowDeleteConfirm(true)
                                }}
                                disabled={isSystemRole(role.name) || (role.users || 0) > 0}
                                title={
                                  isSystemRole(role.name)
                                    ? 'Cannot delete system roles'
                                    : (role.users || 0) > 0
                                      ? 'Cannot delete roles with users'
                                      : 'Delete'
                                }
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
                    {Math.min(currentPage * itemsPerPage, filteredRoles.length)} of {filteredRoles.length} roles
                  </div>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="mb-3">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Role Hierarchy</h5>
            </Card.Header>
            <Card.Body>
              <div className="role-hierarchy">
                <div className="role-item mb-3 p-3 rounded bg-light">
                  <h6 className="mb-2">
                    <Badge bg="danger">ADMIN</Badge>
                  </h6>
                  <p className="text-muted small mb-0">Full system access with all permissions</p>
                </div>
                <div className="role-item mb-3 p-3 rounded bg-light">
                  <h6 className="mb-2">
                    <Badge bg="warning">MODERATOR</Badge>
                  </h6>
                  <p className="text-muted small mb-0">Moderation and content management access</p>
                </div>
                <div className="role-item p-3 rounded bg-light">
                  <h6 className="mb-2">
                    <Badge bg="info">USER</Badge>
                  </h6>
                  <p className="text-muted small mb-0">Basic user access with limited permissions</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-top">
                <p className="small text-muted mb-2">
                  <strong>Total Roles:</strong> {roles.length}
                </p>
                <p className="small text-muted">
                  <strong>Total Users:</strong> {roles.reduce((sum, r) => sum + (r.users || 0), 0)}
                </p>
              </div>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">Role Tips</h5>
            </Card.Header>
            <Card.Body>
              <ul className="small text-muted mb-0">
                <li>System roles (ADMIN, MODERATOR, USER) cannot be deleted</li>
                <li>Each role can have multiple permissions</li>
                <li>Users are automatically counted based on assignments</li>
                <li>Inactive roles cannot be assigned to new users</li>
                <li>Custom roles can be created and managed freely</li>
              </ul>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Add/Edit Role Modal */}
      <Modal show={showModal} onHide={handleCloseModal} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editingRole ? 'Edit Role' : 'Add New Role'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {validationErrors.length > 0 && (
            <Alert variant="danger" dismissible onClose={() => setValidationErrors([])}>
              <Alert.Heading>Validation Errors</Alert.Heading>
              <ul className="mb-0">
                {validationErrors.map((error, i) => (
                  <li key={i}>{error}</li>
                ))}
              </ul>
            </Alert>
          )}

          <Form onSubmit={handleSaveRole}>
            <Form.Group className="mb-3">
              <Form.Label>Role Name *</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g., Editor, Contributor"
                disabled={!!editingRole && isSystemRole(editingRole.name)}
              />
              <Form.Text className="text-muted">Unique identifier for this role</Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Description *</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Describe the purpose and responsibilities of this role"
              />
              <Form.Text className="text-muted">
                {formData.description.length}/500 characters
              </Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Status</Form.Label>
              <Form.Select name="status" value={formData.status} onChange={handleInputChange}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Form.Select>
              <Form.Text className="text-muted">Active roles can be assigned to users</Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Assigned Permissions</Form.Label>
              <div className="border rounded p-3" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {permissions.length === 0 ? (
                  <p className="text-muted small mb-0">
                    No permissions available. Please create permissions first.
                  </p>
                ) : (
                  <div>
                    {permissions.map((permission) => (
                      <Form.Check
                        key={permission.id}
                        type="checkbox"
                        id={`perm-${permission.id}`}
                        label={
                          <span>
                            <strong>{permission.name}</strong>
                            <br />
                            <small className="text-muted">
                              {permission.code} • {permission.category}
                              {permission.metadata?.riskLevel && (
                                <Badge
                                  bg={
                                    permission.metadata.riskLevel === 'high'
                                      ? 'danger'
                                      : permission.metadata.riskLevel === 'medium'
                                        ? 'warning'
                                        : 'success'
                                  }
                                  className="ms-2"
                                >
                                  {permission.metadata.riskLevel}
                                </Badge>
                              )}
                            </small>
                          </span>
                        }
                        checked={formData.permissionIds.includes(permission.id)}
                        onChange={(e) => handlePermissionChange(permission.id, e.target.checked)}
                        className="mb-3"
                      />
                    ))}
                  </div>
                )}
              </div>
              <Form.Text className="text-muted d-block mt-2">
                Selected: {formData.permissionIds.length} permission(s)
              </Form.Text>
            </Form.Group>

            {editingRole && isSystemRole(editingRole.name) && (
              <Alert variant="info" className="small">
                System roles cannot have their name or description modified. You can only toggle their status and
                permissions.
              </Alert>
            )}
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseModal}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSaveRole} disabled={saving}>
            {saving && <Spinner className="me-2" />}
            {editingRole ? 'Update Role' : 'Create Role'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteConfirm} onHide={() => setShowDeleteConfirm(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="text-danger">Delete Role</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="warning">
            <strong>Warning!</strong> This action cannot be undone.
          </Alert>
          <p>Are you sure you want to delete this role? This role will be removed from all users.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteRole} disabled={saving}>
            {saving && <Spinner className="me-2" />}
            Delete Role
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default RoleSettings
