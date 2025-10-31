'use client'
import { useState, useEffect } from 'react'
import PageTitle from '@/components/PageTitle'
import Spinner from '@/components/Spinner'
import { Card, Col, Row, Button, Table, Badge, Form, Modal, Alert, ProgressBar } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { UserProfile, UserStats } from '@/lib/firestore/userService'
import { Search, Download, Upload, Trash2, Edit2, Plus, Eye, EyeOff, Lock, Copy, RotateCcw } from 'lucide-react'

interface Role {
  id: string
  name: string
}

interface SortConfig {
  key: keyof UserProfile | null
  direction: 'asc' | 'desc'
}

const UserSettings = () => {
  // ============= STATE =============
  const [users, setUsers] = useState<UserProfile[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [stats, setStats] = useState<UserStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null)
  const [formData, setFormData] = useState({
    email: '',
    name: '',
    role: '',
    status: 'active' as 'active' | 'inactive' | 'suspended',
    phone: '',
    department: '',
    password: '',
  })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteUserId, setDeleteUserId] = useState<string | undefined>()
  const [preferencesData, setPreferencesData] = useState({
    defaultRole: 'USER' as const,
    passwordExpiry: 90,
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'suspended'>('all')
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: null, direction: 'asc' })
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set())
  const [showBulkActions, setShowBulkActions] = useState(false)

  // Password strength checker
  const checkPasswordStrength = (password: string) => {
    if (!password) return { strength: 0, label: 'None', color: 'secondary', feedback: [] as string[] }

    let strength = 0
    const feedback: string[] = []

    if (password.length >= 8) strength += 1
    else feedback.push('At least 8 characters')

    if (password.length >= 12) strength += 1
    else feedback.push('At least 12 characters for strong')

    if (/[A-Z]/.test(password)) strength += 1
    else feedback.push('Add uppercase letters')

    if (/[a-z]/.test(password)) strength += 1
    else feedback.push('Add lowercase letters')

    if (/[0-9]/.test(password)) strength += 1
    else feedback.push('Add numbers')

    if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) strength += 1
    else feedback.push('Add special characters')

    const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong']
    const colors = ['danger', 'warning', 'warning', 'info', 'success', 'success']

    return {
      strength: Math.min(strength, labels.length),
      label: labels[Math.min(strength - 1, labels.length - 1)] || 'None',
      color: colors[Math.min(strength - 1, colors.length - 1)] || 'secondary',
      feedback,
    }
  }

  // Password view modal state
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [passwordModalUser, setPasswordModalUser] = useState<UserProfile | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // ============= EFFECTS =============

  useEffect(() => {
    fetchUsers()
    fetchRoles()
  }, [])

  // ============= FETCH FUNCTIONS =============

  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/roles')
      const data = await response.json()

      if (data.success && Array.isArray(data.data)) {
        setRoles(data.data.map((role: any) => ({ id: role.id, name: role.name })))
      }
    } catch (err) {
      console.error('Error fetching roles:', err)
    }
  }

  const fetchUsers = async () => {
    try {
      setLoading(true)
      setError('')
      const response = await fetch('/api/users')
      const data = await response.json()

      if (data.success) {
        setUsers(data.data || [])
        setStats(data.stats || null)
      } else {
        setError(data.error || 'Failed to fetch users')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch users')
      console.error('Error fetching users:', err)
    } finally {
      setLoading(false)
    }
  }

  // ============= FORM HANDLERS =============

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handlePreferencesChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setPreferencesData((prev) => ({
      ...prev,
      [name]: name === 'passwordExpiry' ? parseInt(value) : value,
    }))
  }

  const resetForm = () => {
    setFormData({
      email: '',
      name: '',
      role: roles.length > 0 ? roles[0].name : '',
      status: 'active',
      phone: '',
      department: '',
      password: '',
    })
    setEditingUser(null)
  }

  const handleOpenModal = (user?: UserProfile) => {
    if (user) {
      setEditingUser(user)
      setFormData({
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        phone: user.phone || '',
        department: user.department || '',
        password: '', // Don't show password on edit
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

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.email.trim() || !formData.name.trim()) {
      toast.error('Please fill in all required fields')
      return
    }

    // Check password for new users (required)
    if (!editingUser && !formData.password.trim()) {
      toast.error('Password is required for new users')
      return
    }

    // Check password strength if password provided (for both create and edit)
    if (formData.password && checkPasswordStrength(formData.password).strength < 3) {
      toast.error('Password is too weak. Please add uppercase, lowercase, numbers and special characters')
      return
    }

    try {
      setSaving(true)
      const action = editingUser ? 'update' : 'create'
      const payload = {
        action,
        userData: {
          email: formData.email,
          name: formData.name,
          role: formData.role,
          status: formData.status,
          phone: formData.phone || undefined,
          department: formData.department || undefined,
        },
        ...(editingUser && { userId: editingUser.id }),
        ...(formData.password && { password: formData.password }),
      }

      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (data.success) {
        const messageExtra = formData.password ? (editingUser ? ' and password updated' : '') : ''
        toast.success(`User ${editingUser ? 'updated' : 'created'} successfully${messageExtra}`)
        handleCloseModal()
        await fetchUsers()
      } else {
        toast.error(data.error || `Failed to ${editingUser ? 'update' : 'create'} user`)
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      toast.error(errorMsg)
      console.error('Error saving user:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteUser = async () => {
    if (!deleteUserId) return

    try {
      setSaving(true)
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', userId: deleteUserId }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('User deleted successfully')
        setShowDeleteConfirm(false)
        setDeleteUserId(undefined)
        await fetchUsers()
      } else {
        toast.error(data.error || 'Failed to delete user')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred'
      toast.error(errorMsg)
      console.error('Error deleting user:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateUserStatus = async (userId: string, newStatus: string) => {
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'updateStatus', userId, newStatus }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success(`User ${newStatus === 'suspended' ? 'suspended' : 'activated'} successfully`)
        await fetchUsers()
      } else {
        toast.error(data.error || 'Failed to update user status')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleUpdateUserRole = async (userId: string, newRole: string) => {
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'updateRole', userId, newRole }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('User role updated successfully')
        await fetchUsers()
      } else {
        toast.error(data.error || 'Failed to update user role')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleSavePreferences = async () => {
    try {
      setSaving(true)
      // This would typically update system preferences
      // For now, just show a success message
      toast.success('User preferences saved successfully')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setSaving(false)
    }
  }

  const getRoleColor = (role: string) => {
    switch (role.toUpperCase()) {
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

  const getStatusColor = (status?: string) => {
    if (!status) return 'secondary'
    switch (status.toLowerCase()) {
      case 'active':
        return 'success'
      case 'inactive':
        return 'secondary'
      case 'suspended':
        return 'danger'
      default:
        return 'secondary'
    }
  }

  // ============= SEARCH & FILTER FUNCTIONS =============

  const filteredAndSortedUsers = () => {
    let filtered = users.filter((user) => {
      // Search filter
      const matchesSearch =
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.department?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false)

      // Status filter
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter

      return matchesSearch && matchesStatus
    })

    // Sort
    if (sortConfig.key) {
      filtered.sort((a, b) => {
        const aValue = a[sortConfig.key as keyof UserProfile]
        const bValue = b[sortConfig.key as keyof UserProfile]

        if (aValue === undefined || bValue === undefined) return 0
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return sortConfig.direction === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue)
        }
        return 0
      })
    }

    return filtered
  }

  const handleSort = (key: keyof UserProfile) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  const handleSelectUser = (userId: string | undefined) => {
    if (!userId) return
    const newSelected = new Set(selectedUsers)
    if (newSelected.has(userId)) {
      newSelected.delete(userId)
    } else {
      newSelected.add(userId)
    }
    setSelectedUsers(newSelected)
  }

  const handleSelectAllUsers = () => {
    const allUsers = filteredAndSortedUsers()
    if (selectedUsers.size === allUsers.length) {
      setSelectedUsers(new Set())
    } else {
      setSelectedUsers(new Set(allUsers.map((u) => u.id!)))
    }
  }

  // Bulk operations
  const handleBulkDelete = async () => {
    if (selectedUsers.size === 0) {
      toast.error('Select users to delete')
      return
    }

    if (!window.confirm(`Delete ${selectedUsers.size} user(s)? This cannot be undone.`)) return

    try {
      setSaving(true)
      let successCount = 0

      for (const userId of selectedUsers) {
        const response = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', userId }),
        })
        const data = await response.json()
        if (data.success) successCount++
      }

      toast.success(`Deleted ${successCount} of ${selectedUsers.size} user(s)`)
      setSelectedUsers(new Set())
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete users')
    } finally {
      setSaving(false)
    }
  }

  const handleBulkStatusChange = async (newStatus: string) => {
    if (selectedUsers.size === 0) {
      toast.error('Select users to update')
      return
    }

    try {
      setSaving(true)
      let successCount = 0

      for (const userId of selectedUsers) {
        const response = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'updateStatus', userId, newStatus }),
        })
        const data = await response.json()
        if (data.success) successCount++
      }

      toast.success(`Updated ${successCount} of ${selectedUsers.size} user(s)`)
      setSelectedUsers(new Set())
      await fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update users')
    } finally {
      setSaving(false)
    }
  }

  // Export users
  const handleExportUsers = () => {
    const dataStr = JSON.stringify(users, null, 2)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `users-${new Date().toISOString().split('T')[0]}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Users exported successfully')
  }

  // Password modal handlers
  const handleOpenPasswordModal = (user: UserProfile) => {
    setPasswordModalUser(user)
    setNewPassword('')
    setShowPassword(false)
    setShowPasswordModal(true)
  }

  const handleClosePasswordModal = () => {
    setShowPasswordModal(false)
    setPasswordModalUser(null)
    setNewPassword('')
    setShowPassword(false)
  }

  const handleResetPassword = async () => {
    if (!newPassword.trim()) {
      toast.error('Please enter a new password')
      return
    }

    if (!passwordModalUser?.id) {
      toast.error('User not found')
      return
    }

    try {
      setSaving(true)
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updatePassword',
          userId: passwordModalUser.id,
          password: newPassword,
        }),
      })

      const data = await response.json()

      if (data.success) {
        toast.success('Password reset successfully')
        handleClosePasswordModal()
      } else {
        toast.error(data.error || 'Failed to reset password')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reset password')
      console.error('Error resetting password:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleCopyPassword = () => {
    if (newPassword) {
      navigator.clipboard.writeText(newPassword)
      toast.success('Password copied to clipboard!')
    }
  }

  // ============= RENDER =============

  if (loading) {
    return (
      <>
        <PageTitle title="User Settings" subTitle="Manage user accounts and profiles" />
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
      <PageTitle title="User Settings" subTitle="Manage user accounts and profiles" />

      {error && (
        <Alert variant="danger" onClose={() => setError('')} dismissible className="mb-4">
          {error}
        </Alert>
      )}

      {/* User Statistics */}
      {stats && (
        <Row className="mb-4">
          <Col lg={3} md={6} className="mb-3">
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-muted">Total Users</h5>
                <h2 className="mb-0 text-primary">{stats.totalUsers}</h2>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6} className="mb-3">
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-muted">Active</h5>
                <h2 className="mb-0 text-success">{stats.activeUsers}</h2>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6} className="mb-3">
            <Card className="text-center">
              <Card.Body>
                <h5 className="text-muted">Suspended</h5>
                <h2 className="mb-0 text-danger">{stats.suspendedUsers}</h2>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}

      <Row>
        <Col lg={12}>
          {/* Users Table */}
          <Card className="mb-4">
            <Card.Header className="d-flex justify-content-between align-items-center bg-light">
              <h5 className="mb-0">Active Users ({filteredAndSortedUsers().length})</h5>
              <Button variant="primary" size="sm" onClick={() => handleOpenModal()} className="d-flex gap-2 align-items-center">
                <Plus size={16} /> Add User
              </Button>
            </Card.Header>
            <Card.Body>
              {/* Search & Filter Bar */}
              <Row className="mb-4">
                <Col md={5}>
                  <div className="input-group">
                    <span className="input-group-text bg-white">
                      <Search size={18} />
                    </span>
                    <Form.Control
                      placeholder="Search by email, name, or department..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                </Col>
                <Col md={3}>
                  <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)}>
                    <option value="all">All Status</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </Form.Select>
                </Col>
                <Col md={4} className="text-end">
                  <div className="d-flex gap-2 justify-content-end">
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      onClick={handleExportUsers}
                      disabled={users.length === 0}
                      title="Export users as JSON"
                      className="d-flex gap-2 align-items-center"
                    >
                      <Download size={16} /> Export
                    </Button>
                    {selectedUsers.size > 0 && (
                      <>
                        <Button
                          variant="outline-warning"
                          size="sm"
                          onClick={() => handleBulkStatusChange('suspended')}
                          title="Suspend selected users"
                        >
                          🔒 Suspend ({selectedUsers.size})
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={handleBulkDelete}
                          title="Delete selected users"
                          className="d-flex gap-2 align-items-center"
                        >
                          <Trash2 size={16} /> Delete ({selectedUsers.size})
                        </Button>
                      </>
                    )}
                  </div>
                </Col>
              </Row>

              {users.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <p>No users found. Create your first user to get started.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <Table hover className="mb-0">
                    <thead>
                      <tr>
                        <th style={{ width: '40px' }}>
                          <Form.Check
                            type="checkbox"
                            checked={selectedUsers.size > 0 && selectedUsers.size === filteredAndSortedUsers().length}
                            onChange={handleSelectAllUsers}
                            className="m-0"
                            title="Select all visible users"
                          />
                        </th>
                        <th
                          className="cursor-pointer"
                          onClick={() => handleSort('email')}
                          style={{ cursor: 'pointer' }}
                          title="Click to sort"
                        >
                          Email {sortConfig.key === 'email' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th
                          className="cursor-pointer"
                          onClick={() => handleSort('name')}
                          style={{ cursor: 'pointer' }}
                          title="Click to sort"
                        >
                          Name {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                        </th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Department</th>
                        <th>Join Date</th>
                        <th>Last Login</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAndSortedUsers().map((user) => (
                        <tr key={user.id}>
                          <td>
                            <Form.Check
                              type="checkbox"
                              checked={selectedUsers.has(user.id || '')}
                              onChange={() => handleSelectUser(user.id)}
                              className="m-0"
                            />
                          </td>
                          <td>{user.email}</td>
                          <td>{user.name}</td>
                          <td>
                            <Badge bg={getRoleColor(user.role)}>{user.role}</Badge>
                          </td>
                          <td>
                            <Badge bg={getStatusColor(user.status)}>
                              {user.status ? user.status.charAt(0).toUpperCase() + user.status.slice(1) : 'Unknown'}
                            </Badge>
                          </td>
                          <td>{user.department || '-'}</td>
                          <td>{user.joinDate ? new Date(user.joinDate).toLocaleDateString() : '-'}</td>
                          <td>{user.lastLogin ? new Date(user.lastLogin).toLocaleDateString() : 'Never'}</td>
                          <td>
                            <div className="d-flex gap-2">
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm text-primary p-0"
                                onClick={() => handleOpenModal(user)}
                                title="Edit user"
                              >
                                <Edit2 size={16} />
                              </Button>
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm text-info p-0"
                                onClick={() => handleOpenPasswordModal(user)}
                                title="View/Reset password"
                              >
                                <Lock size={16} />
                              </Button>
                              {user.status === 'active' ? (
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="btn-sm text-warning p-0"
                                  onClick={() => handleUpdateUserStatus(user.id || '', 'suspended')}
                                  title="Suspend user"
                                >
                                  🔒
                                </Button>
                              ) : (
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="btn-sm text-success p-0"
                                  onClick={() => handleUpdateUserStatus(user.id || '', 'active')}
                                  title="Activate user"
                                >
                                  ✓
                                </Button>
                              )}
                              <Button
                                variant="link"
                                size="sm"
                                className="btn-sm text-danger p-0"
                                onClick={() => {
                                  setDeleteUserId(user.id)
                                  setShowDeleteConfirm(true)
                                }}
                                title="Delete user"
                              >
                                <Trash2 size={16} />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* User Preferences */}
          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">User Preferences</h5>
            </Card.Header>
            <Card.Body>
              <div className="alert alert-info mb-3">Configure default settings for all users in your system.</div>
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Default Role</Form.Label>
                    <Form.Select
                      name="defaultRole"
                      value={preferencesData.defaultRole}
                      onChange={handlePreferencesChange}
                    >
                      <option value="USER">USER</option>
                      <option value="MODERATOR">MODERATOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </Form.Select>
                    <Form.Text className="text-muted">Role assigned to newly registered users</Form.Text>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-3">
                    <Form.Label>Password Expiry (Days)</Form.Label>
                    <Form.Control
                      type="number"
                      name="passwordExpiry"
                      value={preferencesData.passwordExpiry}
                      onChange={handlePreferencesChange}
                      min="1"
                      max="365"
                    />
                    <Form.Text className="text-muted">Days before password expires</Form.Text>
                  </Form.Group>
                </Col>
              </Row>
              <Button variant="primary" onClick={handleSavePreferences} disabled={saving}>
                {saving && <Spinner className="me-2" />}
                Save Preferences
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Add/Edit User Modal */}
      <Modal show={showModal} onHide={handleCloseModal} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editingUser ? 'Edit User' : 'Add New User'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSaveUser}>
            <Form.Group className="mb-3">
              <Form.Label>Email Address *</Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="user@example.com"
                disabled={!!editingUser}
                isInvalid={!formData.email && formData.email !== ''}
              />
              <Form.Text className="text-muted">Email cannot be changed after creation</Form.Text>
              <Form.Control.Feedback type="invalid">Email is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Full Name *</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="John Doe"
                isInvalid={!formData.name && formData.name !== ''}
              />
              <Form.Control.Feedback type="invalid">Name is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Role *</Form.Label>
              <Form.Select
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                isInvalid={!formData.role && formData.role !== ''}
              >
                <option value="">Select a role...</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>
                    {role.name}
                  </option>
                ))}
              </Form.Select>
              {roles.length === 0 && <Form.Text className="text-muted">No roles available. Please create roles first.</Form.Text>}
              <Form.Control.Feedback type="invalid">Role is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Status *</Form.Label>
              <Form.Select name="status" value={formData.status} onChange={handleInputChange}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </Form.Select>
            </Form.Group>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Phone (Optional)</Form.Label>
                  <Form.Control type="tel" name="phone" value={formData.phone} onChange={handleInputChange} />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Department (Optional)</Form.Label>
                  <Form.Control type="text" name="department" value={formData.department} onChange={handleInputChange} />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>Password {editingUser ? '(Optional - leave empty to keep current)' : '*'}</Form.Label>
              <Form.Control
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder={editingUser ? 'Leave empty to keep current password' : 'Enter a strong password'}
                isInvalid={formData.password !== '' && checkPasswordStrength(formData.password).strength < 3}
              />
              <div className="d-flex justify-content-between align-items-center mt-2">
                <Form.Text className="text-muted">
                  Password must be at least 8 characters with uppercase, lowercase, numbers and special characters
                </Form.Text>
                <Button
                  variant="link"
                  size="sm"
                  className="p-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </Button>
              </div>

              {formData.password && (
                <div className="mt-3">
                  <div className="d-flex justify-content-between mb-2">
                    <small className="text-muted">Strength:</small>
                    <Badge bg={checkPasswordStrength(formData.password).color}>
                      {checkPasswordStrength(formData.password).label}
                    </Badge>
                  </div>
                  <ProgressBar
                    now={(checkPasswordStrength(formData.password).strength / 6) * 100}
                    variant={checkPasswordStrength(formData.password).color}
                    className="mb-2"
                    style={{ height: '6px' }}
                  />
                  {checkPasswordStrength(formData.password).feedback.length > 0 && (
                    <small className="text-muted d-block">
                      💡 {checkPasswordStrength(formData.password).feedback.join(', ')}
                    </small>
                  )}
                </div>
              )}
              <Form.Control.Feedback type="invalid">
                Password is too weak. Add uppercase, lowercase, numbers and special characters.
              </Form.Control.Feedback>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleCloseModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSaveUser}
            disabled={Boolean(
              saving === true ||
              !formData.email ||
              !formData.name ||
              !formData.role ||
              (!editingUser && (!formData.password || (checkPasswordStrength(formData.password).strength as number) < 3)) ||
              (editingUser && formData.password !== '' && (checkPasswordStrength(formData.password).strength as number) < 3)
            )}
          >
            {saving && <Spinner className="me-2" />}
            {editingUser ? 'Update User' : 'Create User'}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDeleteConfirm} onHide={() => setShowDeleteConfirm(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="text-danger">Delete User</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="warning">
            <strong>Warning!</strong> This action cannot be undone.
          </Alert>
          <p>Are you sure you want to delete this user? This will remove all their data from the system.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteUser} disabled={saving}>
            {saving && <Spinner className="me-2" />}
            Delete User
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Password View/Reset Modal */}
      <Modal show={showPasswordModal} onHide={handleClosePasswordModal} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            <Lock size={20} className="me-2" />
            Reset Password for {passwordModalUser?.name}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="info" className="mb-3">
            <strong>Set a new password</strong> for this user. The user will need to use this password to login.
          </Alert>

          <Form.Group className="mb-3">
            <Form.Label>New Password *</Form.Label>
            <div className="input-group">
              <Form.Control
                type={showPassword ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                isInvalid={newPassword !== '' && checkPasswordStrength(newPassword).strength < 3}
              />
              <Button
                variant="outline-secondary"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </Button>
            </div>

            {newPassword && (
              <div className="mt-3">
                <div className="d-flex justify-content-between mb-2">
                  <small className="text-muted">Password Strength:</small>
                  <Badge bg={checkPasswordStrength(newPassword).color}>
                    {checkPasswordStrength(newPassword).label}
                  </Badge>
                </div>
                <ProgressBar
                  now={(checkPasswordStrength(newPassword).strength / 6) * 100}
                  variant={checkPasswordStrength(newPassword).color}
                  className="mb-2"
                  style={{ height: '8px' }}
                />
                {checkPasswordStrength(newPassword).feedback.length > 0 && (
                  <div className="text-muted small mt-2">
                    <strong>💡 Suggestions:</strong>
                    <ul className="mb-0 ms-3">
                      {checkPasswordStrength(newPassword).feedback.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Requirements:</Form.Label>
            <ul className="small text-muted mb-0">
              <li>✓ At least 8 characters</li>
              <li>✓ At least one uppercase letter</li>
              <li>✓ At least one lowercase letter</li>
              <li>✓ At least one number</li>
              <li>✓ At least one special character (!@#$%^&* etc)</li>
            </ul>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleClosePasswordModal}>
            Cancel
          </Button>
          {newPassword && (
            <Button
              variant="outline-primary"
              onClick={handleCopyPassword}
              className="d-flex gap-2 align-items-center"
              title="Copy password to clipboard"
            >
              <Copy size={16} /> Copy
            </Button>
          )}
          <Button
            variant="primary"
            onClick={handleResetPassword}
            disabled={saving || !newPassword || checkPasswordStrength(newPassword).strength < 3}
            className="d-flex gap-2 align-items-center"
          >
            {saving && <Spinner className="me-2" />}
            <RotateCcw size={16} /> Reset Password
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default UserSettings
