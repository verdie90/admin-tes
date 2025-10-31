'use client'
import PageTitle from '@/components/PageTitle'
import { Card, Col, Row, Form, Button, Alert, Spinner } from 'react-bootstrap'
import { useState, useEffect } from 'react'
import { getApplicationSettings, updateApplicationSettings, resetApplicationSettings, ApplicationSettings } from '@/lib/firestore/settingsService'
import { toast } from 'react-toastify'

const ApplicationSettingsPage = () => {
  const [settings, setSettings] = useState<ApplicationSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState<Partial<ApplicationSettings>>({})
  const [showResetConfirm, setShowResetConfirm] = useState(false)

  // Fetch settings on component mount
  useEffect(() => {
    fetchSettings()
  }, [])

  // Update form data when settings change
  useEffect(() => {
    if (settings) {
      setFormData(settings)
    }
  }, [settings])

  const fetchSettings = async () => {
    try {
      setLoading(true)
      setError('')
      const response = await getApplicationSettings()
      
      if (response.success) {
        setSettings(response.data as ApplicationSettings)
      } else {
        setError(response.error || 'Failed to load settings')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }))
  }

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setError('')

      const response = await updateApplicationSettings({
        appName: formData.appName,
        appUrl: formData.appUrl,
        appDescription: formData.appDescription,
        adminEmail: formData.adminEmail,
        supportEmail: formData.supportEmail,
        maintenanceMode: formData.maintenanceMode,
        enableRegistration: formData.enableRegistration,
        enableTwoFactorAuth: formData.enableTwoFactorAuth,
      })

      if (response.success) {
        toast.success('General settings updated successfully')
        setSettings(response.data as ApplicationSettings)
      } else {
        setError(response.error || 'Failed to save settings')
        toast.error(response.error || 'Failed to save settings')
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAPI = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setError('')

      const response = await updateApplicationSettings({
        apiBaseUrl: formData.apiBaseUrl,
        apiKey: formData.apiKey,
        apiVersion: formData.apiVersion,
      })

      if (response.success) {
        toast.success('API settings updated successfully')
        setSettings(response.data as ApplicationSettings)
      } else {
        setError(response.error || 'Failed to save API settings')
        toast.error(response.error || 'Failed to save API settings')
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async () => {
    try {
      setSaving(true)
      setError('')

      const response = await resetApplicationSettings()

      if (response.success) {
        toast.success('Settings reset to default successfully')
        setSettings(response.data as ApplicationSettings)
        setShowResetConfirm(false)
      } else {
        setError(response.error || 'Failed to reset settings')
        toast.error(response.error || 'Failed to reset settings')
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'An error occurred'
      setError(errMsg)
      toast.error(errMsg)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '400px' }}>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </div>
    )
  }

  return (
    <>
      <PageTitle title="Application Settings" subTitle="Configure your application" />
      
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <Row>
        <Col lg={8}>
          <Card className="mb-4">
            <Card.Header className="bg-light">
              <h5 className="mb-0">General Settings</h5>
            </Card.Header>
            <Card.Body>
              <Form onSubmit={handleSaveGeneral}>
                <Form.Group className="mb-3">
                  <Form.Label>Application Name</Form.Label>
                  <Form.Control
                    type="text"
                    name="appName"
                    placeholder="Enter application name"
                    value={formData.appName || ''}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Application URL</Form.Label>
                  <Form.Control
                    type="url"
                    name="appUrl"
                    placeholder="https://example.com"
                    value={formData.appUrl || ''}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Application Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="appDescription"
                    placeholder="Enter application description"
                    value={formData.appDescription || ''}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Admin Email</Form.Label>
                  <Form.Control
                    type="email"
                    name="adminEmail"
                    placeholder="admin@example.com"
                    value={formData.adminEmail || ''}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Support Email</Form.Label>
                  <Form.Control
                    type="email"
                    name="supportEmail"
                    placeholder="support@example.com"
                    value={formData.supportEmail || ''}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Check
                    type="checkbox"
                    name="maintenanceMode"
                    label="Enable Maintenance Mode"
                    checked={formData.maintenanceMode || false}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Check
                    type="checkbox"
                    name="enableRegistration"
                    label="Enable Registration"
                    checked={formData.enableRegistration || false}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Check
                    type="checkbox"
                    name="enableTwoFactorAuth"
                    label="Enable Two-Factor Authentication"
                    checked={formData.enableTwoFactorAuth || false}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <div className="d-flex gap-2">
                  <Button variant="primary" type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-2" />
                        Saving...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </Button>
                  <Button variant="secondary" type="button" onClick={() => setFormData(settings || {})}>
                    Reset Form
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">API Settings</h5>
            </Card.Header>
            <Card.Body>
              <Form onSubmit={handleSaveAPI}>
                <Form.Group className="mb-3">
                  <Form.Label>API Base URL</Form.Label>
                  <Form.Control
                    type="url"
                    name="apiBaseUrl"
                    placeholder="https://api.example.com"
                    value={formData.apiBaseUrl || ''}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>API Key</Form.Label>
                  <Form.Control
                    type="password"
                    name="apiKey"
                    placeholder="Your API key"
                    value={formData.apiKey || ''}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>API Version</Form.Label>
                  <Form.Control
                    type="text"
                    name="apiVersion"
                    placeholder="v1"
                    value={formData.apiVersion || ''}
                    onChange={handleInputChange}
                  />
                </Form.Group>

                <div className="d-flex gap-2">
                  <Button variant="primary" type="submit" disabled={saving}>
                    {saving ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-2" />
                        Saving...
                      </>
                    ) : (
                      'Save Changes'
                    )}
                  </Button>
                  <Button variant="secondary" type="button" onClick={() => setFormData(settings || {})}>
                    Reset Form
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="mb-4">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Application Info</h5>
            </Card.Header>
            <Card.Body>
              <div className="mb-3">
                <p className="text-muted mb-1">Version</p>
                <h6>{settings?.version || 'N/A'}</h6>
              </div>
              <div className="mb-3">
                <p className="text-muted mb-1">Last Updated</p>
                <h6>{settings?.updatedAt ? new Date(settings.updatedAt).toLocaleString() : 'Never'}</h6>
              </div>
              <div className="mb-3">
                <p className="text-muted mb-1">Status</p>
                <span className={`badge ${settings?.status === 'active' ? 'bg-success' : 'bg-danger'}`}>
                  {settings?.status === 'active' ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="mb-3">
                <p className="text-muted mb-1">Database</p>
                <h6>Firebase/Firestore</h6>
              </div>
              <div className="mb-3">
                <p className="text-muted mb-1">Theme</p>
                <h6 className="text-capitalize">{settings?.theme || 'N/A'}</h6>
              </div>
              <Button variant="outline-primary" className="w-100" size="sm">View Logs</Button>
            </Card.Body>
          </Card>

          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">Danger Zone</h5>
            </Card.Header>
            <Card.Body>
              <Alert variant="warning" className="mb-3">
                <small>Reset all settings to default values. This action cannot be undone.</small>
              </Alert>
              {!showResetConfirm ? (
                <Button variant="outline-danger" className="w-100" onClick={() => setShowResetConfirm(true)}>
                  Reset to Default
                </Button>
              ) : (
                <>
                  <Alert variant="danger" className="mb-2">
                    <small>Are you sure? This will reset all settings to default.</small>
                  </Alert>
                  <div className="d-flex gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      className="flex-grow-1"
                      onClick={handleReset}
                      disabled={saving}
                    >
                      {saving ? 'Resetting...' : 'Confirm Reset'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-grow-1"
                      onClick={() => setShowResetConfirm(false)}
                      disabled={saving}
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  )
}

export default ApplicationSettingsPage
