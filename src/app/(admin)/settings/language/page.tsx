'use client'

import { useState, useEffect } from 'react'
import { Container, Row, Col, Card, Button, Table, Badge, Form, Modal, Alert, Spinner } from 'react-bootstrap'
import { Trash2, Edit2, Plus, ChevronDown, ChevronUp, Globe } from 'lucide-react'
import { Language } from '@/lib/firestore/languageService'
import PageTitle from '@/components/PageTitle'

interface FormData {
  code: string
  name: string
  nativeName: string
  direction: 'ltr' | 'rtl'
  completionPercentage: number
  flag?: string
}

interface LanguageStats {
  totalLanguages: number
  activeLanguages: number
  inactiveLanguages: number
  defaultLanguage: string | null
  languagesByDirection: Record<string, number>
  averageCompletion: number
  totalUsers: number
}

interface SortConfig {
  key: keyof Language | null
  direction: 'asc' | 'desc'
}

export default function LanguagePage() {
  // State management
  const [languages, setLanguages] = useState<Language[]>([])
  const [stats, setStats] = useState<LanguageStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState<FormData>({
    code: '',
    name: '',
    nativeName: '',
    direction: 'ltr',
    completionPercentage: 100,
    flag: '',
  })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: null, direction: 'asc' })
  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(new Set())
  const [showInitializeModal, setShowInitializeModal] = useState(false)

  // Fetch languages and stats
  const fetchLanguages = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('/api/languages?action=all')
      const result = await response.json()

      if (result.success && Array.isArray(result.data)) {
        setLanguages(result.data)
      } else {
        setError(result.error || 'Failed to load languages')
      }
    } catch (err) {
      console.error('Error fetching languages:', err)
      setError(err instanceof Error ? err.message : 'Failed to load languages')
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/languages?action=stats')
      const result = await response.json()

      if (result.success) {
        setStats(result.data as LanguageStats)
      }
    } catch (err) {
      console.error('Error fetching stats:', err)
    }
  }

  // Initial load
  useEffect(() => {
    fetchLanguages()
    fetchStats()
  }, [])

  // Handle input change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target as any
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'completionPercentage' ? parseInt(value) : value,
    }))
  }

  // Reset form
  const resetForm = () => {
    setFormData({
      code: '',
      name: '',
      nativeName: '',
      direction: 'ltr',
      completionPercentage: 100,
      flag: '',
    })
    setEditingId(null)
  }

  // Handle add/edit modal
  const handleShowModal = (language?: Language) => {
    if (language) {
      setEditingId(language.id || null)
      setFormData({
        code: language.code,
        name: language.name,
        nativeName: language.nativeName,
        direction: language.direction,
        completionPercentage: language.completionPercentage || 100,
        flag: language.flag || '',
      })
    } else {
      resetForm()
    }
    setShowModal(true)
  }

  // Handle save
  const handleSave = async () => {
    try {
      setError(null)

      // Validate
      if (!formData.code || !formData.name || !formData.nativeName) {
        setError('All fields are required')
        return
      }

      const method = editingId ? 'update' : 'create'
      const action = editingId ? 'update' : 'create'

      const response = await fetch('/api/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          id: editingId,
          data: formData,
        }),
      })

      const result = await response.json()

      if (result.success) {
        setSuccess(`Language ${method === 'create' ? 'created' : 'updated'} successfully`)
        setShowModal(false)
        resetForm()
        fetchLanguages()
        fetchStats()
        setTimeout(() => setSuccess(null), 3000)
      } else {
        setError(result.error || 'Failed to save language')
      }
    } catch (err) {
      console.error('Error saving language:', err)
      setError(err instanceof Error ? err.message : 'Failed to save language')
    }
  }

  // Handle delete
  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this language?')) return

    try {
      setError(null)

      const response = await fetch('/api/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          id,
        }),
      })

      const result = await response.json()

      if (result.success) {
        setSuccess('Language deleted successfully')
        fetchLanguages()
        fetchStats()
        setTimeout(() => setSuccess(null), 3000)
      } else {
        setError(result.error || 'Failed to delete language')
      }
    } catch (err) {
      console.error('Error deleting language:', err)
      setError(err instanceof Error ? err.message : 'Failed to delete language')
    }
  }

  // Handle set default
  const handleSetDefault = async (id: string) => {
    try {
      setError(null)

      const response = await fetch('/api/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setDefault',
          id,
        }),
      })

      const result = await response.json()

      if (result.success) {
        setSuccess('Default language set successfully')
        fetchLanguages()
        fetchStats()
        setTimeout(() => setSuccess(null), 3000)
      } else {
        setError(result.error || 'Failed to set default language')
      }
    } catch (err) {
      console.error('Error setting default language:', err)
      setError(err instanceof Error ? err.message : 'Failed to set default language')
    }
  }

  // Handle activate/deactivate
  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      setError(null)

      const response = await fetch('/api/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isActive ? 'deactivate' : 'activate',
          id,
        }),
      })

      const result = await response.json()

      if (result.success) {
        setSuccess(`Language ${isActive ? 'deactivated' : 'activated'} successfully`)
        fetchLanguages()
        fetchStats()
        setTimeout(() => setSuccess(null), 3000)
      } else {
        setError(result.error || `Failed to ${isActive ? 'deactivate' : 'activate'} language`)
      }
    } catch (err) {
      console.error('Error toggling language:', err)
      setError(err instanceof Error ? err.message : 'Failed to toggle language')
    }
  }

  // Sort languages
  const sortLanguages = (langsToSort: Language[]) => {
    if (!sortConfig.key) return langsToSort

    const sorted = [...langsToSort].sort((a, b) => {
      const aValue = a[sortConfig.key as keyof Language]
      const bValue = b[sortConfig.key as keyof Language]

      if (aValue === undefined || bValue === undefined) return 0
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortConfig.direction === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue)
      }
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue
      }
      return 0
    })

    return sorted
  }

  // Filter languages
  const filteredLanguages = sortLanguages(
    languages.filter((lang) => {
      const matchesSearch =
        lang.name.toLowerCase().includes(search.toLowerCase()) ||
        lang.nativeName.toLowerCase().includes(search.toLowerCase()) ||
        lang.code.toLowerCase().includes(search.toLowerCase())

      const matchesFilter =
        filter === 'all' || (filter === 'active' && lang.isActive) || (filter === 'inactive' && !lang.isActive)

      return matchesSearch && matchesFilter
    })
  )

  // Handle column sort
  const handleSort = (key: keyof Language) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }))
  }

  // Handle select language
  const handleSelectLanguage = (id: string | undefined) => {
    if (!id) return
    const newSelected = new Set(selectedLanguages)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedLanguages(newSelected)
  }

  // Handle select all
  const handleSelectAll = () => {
    if (selectedLanguages.size === filteredLanguages.length) {
      setSelectedLanguages(new Set())
    } else {
      setSelectedLanguages(new Set(filteredLanguages.map((l) => l.id!)))
    }
  }

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedLanguages.size === 0) {
      setError('Select languages to delete')
      return
    }

    if (!window.confirm(`Delete ${selectedLanguages.size} language(s)?`)) return

    try {
      setError(null)
      let successCount = 0

      for (const id of selectedLanguages) {
        const response = await fetch('/api/languages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', id }),
        })
        const result = await response.json()
        if (result.success) successCount++
      }

      setSuccess(`Deleted ${successCount} of ${selectedLanguages.size} language(s)`)
      setSelectedLanguages(new Set())
      fetchLanguages()
      fetchStats()
      setTimeout(() => setSuccess(null), 3000)
    } catch (err) {
      console.error('Error bulk deleting:', err)
      setError(err instanceof Error ? err.message : 'Failed to delete languages')
    }
  }

  // Initialize languages
  const handleInitializeLanguages = async () => {
    try {
      setError(null)

      const response = await fetch('/api/languages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'initialize' }),
      })

      const result = await response.json()

      if (result.success) {
        setSuccess('Default languages initialized successfully (8 languages added)')
        setShowInitializeModal(false)
        fetchLanguages()
        fetchStats()
        setTimeout(() => setSuccess(null), 3000)
      } else {
        setError(result.error || 'Failed to initialize languages')
      }
    } catch (err) {
      console.error('Error initializing languages:', err)
      setError(err instanceof Error ? err.message : 'Failed to initialize languages')
    }
  }

  // Export languages as JSON
  const handleExportLanguages = () => {
    const dataStr = JSON.stringify(languages, null, 2)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `languages-${new Date().toISOString().split('T')[0]}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Container fluid className="py-4">
      {/* Page Title */}
      <PageTitle title="Language Settings" subTitle="Manage system languages and translations" />

      {/* Alerts */}
      {error && <Alert variant="danger" dismissible onClose={() => setError(null)} className="mb-4">{error}</Alert>}
      {success && (
        <Alert variant="success" dismissible onClose={() => setSuccess(null)} className="mb-4">
          {success}
        </Alert>
      )}

      {/* Statistics */}
      <Row className="mb-4">
        <Col md={6} lg={3} className="mb-3">
          <Card className="border-0 shadow-sm">
            <Card.Body className="pb-0">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <p className="text-muted small mb-1">Total Languages</p>
                  <h4 className="mb-0">{stats?.totalLanguages || 0}</h4>
                </div>
                <Globe className="text-primary" size={24} />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <Card className="border-0 shadow-sm">
            <Card.Body className="pb-0">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <p className="text-muted small mb-1">Active Languages</p>
                  <h4 className="mb-0">{stats?.activeLanguages || 0}</h4>
                </div>
                <ChevronUp className="text-success" size={24} />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <Card className="border-0 shadow-sm">
            <Card.Body className="pb-0">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <p className="text-muted small mb-1">Inactive Languages</p>
                  <h4 className="mb-0">{stats?.inactiveLanguages || 0}</h4>
                </div>
                <ChevronDown className="text-warning" size={24} />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6} lg={3} className="mb-3">
          <Card className="border-0 shadow-sm">
            <Card.Body className="pb-0">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <p className="text-muted small mb-1">Avg. Completion</p>
                  <h4 className="mb-0">{stats?.averageCompletion || 0}%</h4>
                </div>
                <Globe className="text-info" size={24} />
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Controls */}
      <Row className="mb-4">
        <Col md={4} className="mb-3 mb-md-0">
          <Form.Control
            type="text"
            placeholder="Search languages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Col>
        <Col md={3} className="mb-3 mb-md-0">
          <Form.Select value={filter} onChange={(e) => setFilter(e.target.value as any)}>
            <option value="all">All Languages</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </Form.Select>
        </Col>
        <Col md={5} className="text-end">
          <div className="d-flex gap-2 justify-content-end">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={handleExportLanguages}
              disabled={languages.length === 0}
              title="Export languages as JSON"
            >
              📥 Export
            </Button>
            <Button
              variant="outline-warning"
              size="sm"
              onClick={() => setShowInitializeModal(true)}
              title="Initialize with 8 default languages"
            >
              ⚡ Initialize
            </Button>
            {selectedLanguages.size > 0 && (
              <Button
                variant="outline-danger"
                size="sm"
                onClick={handleBulkDelete}
                title={`Delete ${selectedLanguages.size} selected`}
              >
                🗑️ Delete ({selectedLanguages.size})
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleShowModal()}
              className="d-inline-flex align-items-center gap-2"
            >
              <Plus size={16} /> Add
            </Button>
          </div>
        </Col>
      </Row>

      {/* Languages Table */}
      <Card className="border-0 shadow-sm">
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" role="status" className="mb-3">
                <span className="visually-hidden">Loading...</span>
              </Spinner>
              <p className="text-muted">Loading languages...</p>
            </div>
          ) : filteredLanguages.length === 0 ? (
            <div className="text-center py-5">
              <p className="text-muted">No languages found</p>
            </div>
          ) : (
            <div className="table-responsive">
              <Table className="mb-0">
                <thead className="bg-light">
                  <tr>
                    <th style={{ width: '40px' }}>
                      <Form.Check
                        type="checkbox"
                        checked={selectedLanguages.size > 0 && selectedLanguages.size === filteredLanguages.length}
                        onChange={handleSelectAll}
                        className="m-0"
                        title={selectedLanguages.size > 0 ? 'Deselect all' : 'Select all'}
                      />
                    </th>
                    <th className="cursor-pointer" onClick={() => handleSort('code')} style={{ cursor: 'pointer' }}>
                      Code {sortConfig.key === 'code' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className="cursor-pointer" onClick={() => handleSort('name')} style={{ cursor: 'pointer' }}>
                      Language {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </th>
                    <th className="cursor-pointer" onClick={() => handleSort('nativeName')} style={{ cursor: 'pointer' }}>
                      Native Name {sortConfig.key === 'nativeName' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </th>
                    <th>Direction</th>
                    <th className="cursor-pointer" onClick={() => handleSort('completionPercentage')} style={{ cursor: 'pointer' }}>
                      Completion {sortConfig.key === 'completionPercentage' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </th>
                    <th>Status</th>
                    <th>Default</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLanguages.map((lang) => (
                    <tr key={lang.id}>
                      <td>
                        <Form.Check
                          type="checkbox"
                          checked={selectedLanguages.has(lang.id || '')}
                          onChange={() => handleSelectLanguage(lang.id)}
                          className="m-0"
                        />
                      </td>
                      <td>
                        <code>{lang.code}</code>
                      </td>
                      <td>
                        {lang.flag && <span className="me-2">{lang.flag}</span>}
                        {lang.name}
                      </td>
                      <td className="text-muted">{lang.nativeName}</td>
                      <td>
                        <Badge bg={lang.direction === 'rtl' ? 'info' : 'secondary'}>{lang.direction.toUpperCase()}</Badge>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="progress flex-grow-1"
                            style={{ height: '6px', minWidth: '50px' }}
                          >
                            <div
                              className={`progress-bar ${
                                (lang.completionPercentage || 0) >= 80
                                  ? 'bg-success'
                                  : (lang.completionPercentage || 0) >= 50
                                    ? 'bg-warning'
                                    : 'bg-danger'
                              }`}
                              style={{ width: `${lang.completionPercentage || 0}%` }}
                            />
                          </div>
                          <small>{lang.completionPercentage || 0}%</small>
                        </div>
                      </td>
                      <td>
                        {lang.isActive ? (
                          <Badge bg="success">Active</Badge>
                        ) : (
                          <Badge bg="secondary">Inactive</Badge>
                        )}
                      </td>
                      <td>
                        {lang.isDefault ? (
                          <Badge bg="primary">Default</Badge>
                        ) : (
                          <Button
                            variant="link"
                            size="sm"
                            className="text-muted p-0"
                            onClick={() => handleSetDefault(lang.id!)}
                          >
                            Set as Default
                          </Button>
                        )}
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0 text-primary"
                            onClick={() => handleShowModal(lang)}
                            title="Edit"
                          >
                            <Edit2 size={16} />
                          </Button>
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0 text-danger"
                            onClick={() => handleDelete(lang.id!)}
                            title="Delete"
                            disabled={lang.isDefault}
                          >
                            <Trash2 size={16} />
                          </Button>
                          <Form.Check
                            type="switch"
                            id={`toggle-${lang.id}`}
                            checked={lang.isActive}
                            onChange={() => handleToggleActive(lang.id!, lang.isActive)}
                            disabled={lang.isDefault}
                            className="ps-0"
                          />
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

      {/* Add/Edit Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingId ? 'Edit Language' : 'Add Language'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Language Code (ISO 639-1) *</Form.Label>
              <Form.Control
                type="text"
                name="code"
                value={formData.code}
                onChange={handleChange}
                placeholder="e.g., en, id, zh"
                maxLength={2}
                disabled={!!editingId}
                isInvalid={!formData.code && formData.code !== ''}
              />
              <Form.Text className="text-muted">Two-letter language code (e.g., en, id, fr)</Form.Text>
              <Form.Control.Feedback type="invalid">Language code is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Language Name *</Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g., English"
                isInvalid={!formData.name && formData.name !== ''}
              />
              <Form.Text className="text-muted">English name of the language</Form.Text>
              <Form.Control.Feedback type="invalid">Language name is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Native Name *</Form.Label>
              <Form.Control
                type="text"
                name="nativeName"
                value={formData.nativeName}
                onChange={handleChange}
                placeholder="e.g., English, Bahasa Indonesia"
                isInvalid={!formData.nativeName && formData.nativeName !== ''}
              />
              <Form.Text className="text-muted">Language name in its native script</Form.Text>
              <Form.Control.Feedback type="invalid">Native name is required</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Direction *</Form.Label>
              <Form.Select name="direction" value={formData.direction} onChange={handleChange}>
                <option value="ltr">Left to Right (LTR)</option>
                <option value="rtl">Right to Left (RTL)</option>
              </Form.Select>
              <Form.Text className="text-muted">Text writing direction</Form.Text>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Translation Completion (%)</Form.Label>
              <div className="d-flex gap-2 align-items-center">
                <Form.Range
                  name="completionPercentage"
                  value={formData.completionPercentage}
                  onChange={handleChange}
                  min={0}
                  max={100}
                  className="flex-grow-1"
                />
                <small className="text-muted" style={{ minWidth: '50px' }}>
                  {formData.completionPercentage}%
                </small>
              </div>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Flag Emoji (Optional)</Form.Label>
              <Form.Control
                type="text"
                name="flag"
                value={formData.flag}
                onChange={handleChange}
                placeholder="e.g., 🇬🇧"
                maxLength={2}
              />
              <Form.Text className="text-muted">Single emoji to represent the language</Form.Text>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={!formData.code || !formData.name || !formData.nativeName}>
            {editingId ? 'Update Language' : 'Create Language'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Initialize Modal */}
      <Modal show={showInitializeModal} onHide={() => setShowInitializeModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Initialize Default Languages</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>This will add 8 default languages to your system:</p>
          <ul className="mb-3">
            <li>🇬🇧 English (en) - Default</li>
            <li>🇮🇩 Indonesian (id)</li>
            <li>🇨🇳 Chinese (zh)</li>
            <li>🇯🇵 Japanese (ja)</li>
            <li>🇪🇸 Spanish (es)</li>
            <li>🇫🇷 French (fr)</li>
            <li>🇩🇪 German (de)</li>
            <li>🇸🇦 Arabic (ar)</li>
          </ul>
          <Alert variant="info" className="mb-0">
            <small>Existing languages will not be affected. This operation is safe to run.</small>
          </Alert>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowInitializeModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleInitializeLanguages}>
            Initialize Languages
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  )
}
