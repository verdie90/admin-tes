'use client'
import { useState, useEffect } from 'react'
import PageTitle from '@/components/PageTitle'
import Spinner from '@/components/Spinner'
import { Card, Col, Row, Button, Table, Badge, Form, Modal, Alert, ProgressBar } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { PasswordPolicy, UserPasswordStatus, PasswordStrengthResult } from '@/lib/firestore/passwordService'
import { Lock, Unlock, AlertTriangle, CheckCircle, Clock, Shield, Edit2, Save, X } from 'lucide-react'

interface FormData {
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumbers: boolean
  requireSpecialChars: boolean
  specialChars: string
  expiryDays: number
  historyLimit: number
  lockoutAttempts: number
  lockoutDuration: number
}

const PasswordManagement = () => {
  // ============= STATE =============
  const [policy, setPolicy] = useState<PasswordPolicy | null>(null)
  const [expiredPasswords, setExpiredPasswords] = useState<UserPasswordStatus[]>([])
  const [needsChange, setNeedsChange] = useState<UserPasswordStatus[]>([])
  const [lockedAccounts, setLockedAccounts] = useState<UserPasswordStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showPolicyModal, setShowPolicyModal] = useState(false)
  const [editingPolicy, setEditingPolicy] = useState(false)
  const [formData, setFormData] = useState<FormData>({
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    specialChars: '!@#$%^&*()_+-=[]{}|;:,.<>?',
    expiryDays: 90,
    historyLimit: 5,
    lockoutAttempts: 5,
    lockoutDuration: 15,
  })
  const [passwordTest, setPasswordTest] = useState('')
  const [testResult, setTestResult] = useState<PasswordStrengthResult | null>(null)
  const [showPasswordTester, setShowPasswordTester] = useState(false)

  // ============= EFFECTS =============

  useEffect(() => {
    fetchData()
  }, [])

  // ============= FETCH FUNCTIONS =============

  const fetchData = async () => {
    try {
      setLoading(true)
      setError('')

      // Fetch policy
      const policyRes = await fetch('/api/password?action=policy')
      const policyData = await policyRes.json()
      if (policyData.success) {
        setPolicy(policyData.data)
        setFormData(policyData.data)
      }

      // Fetch expired passwords
      const expiredRes = await fetch('/api/password?action=expired&limit=50')
      const expiredData = await expiredRes.json()
      if (expiredData.success) {
        setExpiredPasswords(expiredData.data || [])
      }

      // Fetch needs change
      const changesRes = await fetch('/api/password?action=needs-change&limit=50')
      const changesData = await changesRes.json()
      if (changesData.success) {
        setNeedsChange(changesData.data || [])
      }

      // Fetch locked accounts
      const lockedRes = await fetch('/api/password?action=locked&limit=50')
      const lockedData = await lockedRes.json()
      if (lockedData.success) {
        setLockedAccounts(lockedData.data || [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch password data')
      console.error('Error fetching data:', err)
    } finally {
      setLoading(false)
    }
  }

  // ============= HANDLER FUNCTIONS =============

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target as any
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : type === 'number' ? parseInt(value) : value,
    }))
  }

  const handleSavePolicy = async () => {
    try {
      setSaving(true)
      const response = await fetch('/api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-policy',
          policy: formData,
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Password policy updated successfully')
        setShowPolicyModal(false)
        setEditingPolicy(false)
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to update policy')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update policy')
      console.error('Error saving policy:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleTestPassword = async () => {
    try {
      const response = await fetch('/api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'validate',
          password: passwordTest,
        }),
      })

      const data = await response.json()
      if (data.success) {
        setTestResult(data.data)
      }
    } catch (err) {
      toast.error('Failed to test password')
    }
  }

  const handleUnlockAccount = async (userId: string) => {
    if (!window.confirm('Unlock this account?')) return

    try {
      const response = await fetch('/api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'unlock',
          userId,
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Account unlocked')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to unlock account')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to unlock account')
    }
  }

  const handleForcePasswordChange = async (userId: string) => {
    if (!window.confirm('Force password change for this user?')) return

    try {
      const response = await fetch('/api/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'force-change',
          userId,
          reason: 'Admin initiated password change',
        }),
      })

      const data = await response.json()
      if (data.success) {
        toast.success('Password change forced')
        await fetchData()
      } else {
        toast.error(data.error || 'Failed to force password change')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to force password change')
    }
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
        <PageTitle title="Password Management" subTitle="Security policies and user password status" />
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {/* Statistics Cards */}
      <Row className="mb-4">
        <Col md={3}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <p className="text-muted mb-1">Expired Passwords</p>
                  <h3 className="mb-0 text-danger">{expiredPasswords.length}</h3>
                </div>
                <AlertTriangle size={32} className="text-danger opacity-50" />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <p className="text-muted mb-1">Needs Password Change</p>
                  <h3 className="mb-0 text-warning">{needsChange.length}</h3>
                </div>
                <Clock size={32} className="text-warning opacity-50" />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <p className="text-muted mb-1">Locked Accounts</p>
                  <h3 className="mb-0 text-info">{lockedAccounts.length}</h3>
                </div>
                <Lock size={32} className="text-info opacity-50" />
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <p className="text-muted mb-1">Policy Status</p>
                  <h5 className="mb-0">
                    <Badge bg="success">Active</Badge>
                  </h5>
                </div>
                <Shield size={32} className="text-success opacity-50" />
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Policy Settings & Tester */}
      <Row className="mb-4">
        <Col md={6}>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-light border-bottom">
              <h5 className="mb-0">Password Policy</h5>
            </Card.Header>
            <Card.Body>
              {policy && !editingPolicy && (
                <>
                  <div className="mb-3">
                    <strong>Minimum Length:</strong>
                    <p className="text-muted">{policy.minLength} characters</p>
                  </div>
                  <div className="mb-3">
                    <strong>Requirements:</strong>
                    <ul className="text-muted mb-0">
                      {policy.requireUppercase && <li>Uppercase letters</li>}
                      {policy.requireLowercase && <li>Lowercase letters</li>}
                      {policy.requireNumbers && <li>Numbers</li>}
                      {policy.requireSpecialChars && <li>Special characters</li>}
                    </ul>
                  </div>
                  <div className="mb-3">
                    <strong>Expiry Policy:</strong>
                    <p className="text-muted">{policy.expiryDays} days</p>
                  </div>
                  <div className="mb-3">
                    <strong>Password History Limit:</strong>
                    <p className="text-muted">{policy.historyLimit} previous passwords</p>
                  </div>
                  <div className="mb-3">
                    <strong>Lockout Policy:</strong>
                    <p className="text-muted">{policy.lockoutAttempts} failed attempts = {policy.lockoutDuration} minute lockout</p>
                  </div>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => {
                      setEditingPolicy(true)
                      setFormData(policy as FormData)
                    }}
                  >
                    <Edit2 size={16} className="me-2" />
                    Edit Policy
                  </Button>
                </>
              )}

              {editingPolicy && (
                <>
                  <Form>
                    <Form.Group className="mb-3">
                      <Form.Label>Minimum Password Length</Form.Label>
                      <Form.Control
                        type="number"
                        name="minLength"
                        value={formData.minLength}
                        onChange={handleInputChange}
                        min="6"
                        max="20"
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Check
                        type="checkbox"
                        name="requireUppercase"
                        label="Require Uppercase Letters"
                        checked={formData.requireUppercase}
                        onChange={handleInputChange}
                      />
                      <Form.Check
                        type="checkbox"
                        name="requireLowercase"
                        label="Require Lowercase Letters"
                        checked={formData.requireLowercase}
                        onChange={handleInputChange}
                      />
                      <Form.Check
                        type="checkbox"
                        name="requireNumbers"
                        label="Require Numbers"
                        checked={formData.requireNumbers}
                        onChange={handleInputChange}
                      />
                      <Form.Check
                        type="checkbox"
                        name="requireSpecialChars"
                        label="Require Special Characters"
                        checked={formData.requireSpecialChars}
                        onChange={handleInputChange}
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Special Characters</Form.Label>
                      <Form.Control
                        type="text"
                        name="specialChars"
                        value={formData.specialChars}
                        onChange={handleInputChange}
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Password Expiry (days)</Form.Label>
                      <Form.Control
                        type="number"
                        name="expiryDays"
                        value={formData.expiryDays}
                        onChange={handleInputChange}
                        min="30"
                        max="365"
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Password History Limit</Form.Label>
                      <Form.Control
                        type="number"
                        name="historyLimit"
                        value={formData.historyLimit}
                        onChange={handleInputChange}
                        min="1"
                        max="10"
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Failed Login Attempts Before Lockout</Form.Label>
                      <Form.Control
                        type="number"
                        name="lockoutAttempts"
                        value={formData.lockoutAttempts}
                        onChange={handleInputChange}
                        min="3"
                        max="10"
                      />
                    </Form.Group>

                    <Form.Group className="mb-3">
                      <Form.Label>Lockout Duration (minutes)</Form.Label>
                      <Form.Control
                        type="number"
                        name="lockoutDuration"
                        value={formData.lockoutDuration}
                        onChange={handleInputChange}
                        min="5"
                        max="120"
                      />
                    </Form.Group>

                    <div className="gap-2 d-flex">
                      <Button variant="primary" size="sm" onClick={handleSavePolicy} disabled={saving}>
                        {saving && <Spinner className="me-2" />}
                        <Save size={16} className="me-2" />
                        Save Policy
                      </Button>
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        onClick={() => {
                          setEditingPolicy(false)
                          setFormData(policy as FormData)
                        }}
                      >
                        <X size={16} className="me-2" />
                        Cancel
                      </Button>
                    </div>
                  </Form>
                </>
              )}
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-light border-bottom">
              <h5 className="mb-0">Password Strength Tester</h5>
            </Card.Header>
            <Card.Body>
              <Form.Group className="mb-3">
                <Form.Label>Test Password</Form.Label>
                <Form.Control
                  type="password"
                  placeholder="Enter password to test..."
                  value={passwordTest}
                  onChange={(e) => setPasswordTest(e.target.value)}
                />
              </Form.Group>

              <Button variant="primary" size="sm" onClick={handleTestPassword} className="mb-3" disabled={!passwordTest}>
                Test Strength
              </Button>

              {testResult && (
                <>
                  <div className="mb-3">
                    <strong>Strength:</strong>
                    <div>
                      <Badge
                        bg={
                          testResult.strength === 'strong'
                            ? 'success'
                            : testResult.strength === 'good'
                              ? 'info'
                              : testResult.strength === 'fair'
                                ? 'warning'
                                : 'danger'
                        }
                      >
                        {testResult.strength.replace('-', ' ')}
                      </Badge>
                    </div>
                  </div>

                  <div className="mb-3">
                    <strong>Score:</strong>
                    <ProgressBar now={(testResult.score / 5) * 100} label={`${testResult.score}/5`} />
                  </div>

                  {testResult.issues.length > 0 && (
                    <Alert variant="warning">
                      <strong>Issues:</strong>
                      <ul className="mb-0 mt-2">
                        {testResult.issues.map((issue, idx) => (
                          <li key={idx}>{issue}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}

                  {testResult.feedback.length > 0 && (
                    <Alert variant="info">
                      <strong>Strengths:</strong>
                      <ul className="mb-0 mt-2">
                        {testResult.feedback.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Expired Passwords Table */}
      {expiredPasswords.length > 0 && (
        <Card className="border-0 shadow-sm mb-4">
          <Card.Header className="bg-light border-bottom">
            <h5 className="mb-0">
              <AlertTriangle size={20} className="me-2 text-danger" />
              Expired Passwords ({expiredPasswords.length})
            </h5>
          </Card.Header>
          <Card.Body className="p-0">
            <div className="table-responsive">
              <Table hover className="mb-0">
                <thead className="bg-light border-bottom">
                  <tr>
                    <th>User ID</th>
                    <th>Last Changed</th>
                    <th>Days Overdue</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expiredPasswords.map((user) => (
                    <tr key={user.userId}>
                      <td>{user.userId}</td>
                      <td>{user.lastChanged?.toLocaleDateString()}</td>
                      <td>
                        <Badge bg="danger">{Math.abs(user.daysUntilExpiry)} days overdue</Badge>
                      </td>
                      <td>
                        <Button
                          variant="sm"
                          className="btn-sm me-2"
                          onClick={() => handleForcePasswordChange(user.userId)}
                          title="Force password change"
                        >
                          Force Change
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card.Body>
        </Card>
      )}

      {/* Locked Accounts Table */}
      {lockedAccounts.length > 0 && (
        <Card className="border-0 shadow-sm mb-4">
          <Card.Header className="bg-light border-bottom">
            <h5 className="mb-0">
              <Lock size={20} className="me-2 text-info" />
              Locked Accounts ({lockedAccounts.length})
            </h5>
          </Card.Header>
          <Card.Body className="p-0">
            <div className="table-responsive">
              <Table hover className="mb-0">
                <thead className="bg-light border-bottom">
                  <tr>
                    <th>User ID</th>
                    <th>Failed Attempts</th>
                    <th>Locked Until</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {lockedAccounts.map((user) => (
                    <tr key={user.userId}>
                      <td>{user.userId}</td>
                      <td>
                        <Badge bg="warning">{user.failedAttempts}</Badge>
                      </td>
                      <td>{user.lockoutUntil?.toLocaleTimeString()}</td>
                      <td>
                        <Button
                          variant="sm"
                          className="btn-sm"
                          onClick={() => handleUnlockAccount(user.userId)}
                          title="Unlock account"
                        >
                          <Unlock size={16} className="me-1" />
                          Unlock
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card.Body>
        </Card>
      )}

      {/* Needs Password Change Table */}
      {needsChange.length > 0 && (
        <Card className="border-0 shadow-sm">
          <Card.Header className="bg-light border-bottom">
            <h5 className="mb-0">
              <Clock size={20} className="me-2 text-warning" />
              Needs Password Change ({needsChange.length})
            </h5>
          </Card.Header>
          <Card.Body className="p-0">
            <div className="table-responsive">
              <Table hover className="mb-0">
                <thead className="bg-light border-bottom">
                  <tr>
                    <th>User ID</th>
                    <th>Last Changed</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {needsChange.map((user) => (
                    <tr key={user.userId}>
                      <td>{user.userId}</td>
                      <td>{user.lastChanged?.toLocaleDateString()}</td>
                      <td>
                        <Badge bg="warning">Requires Change</Badge>
                      </td>
                      <td>
                        <Button
                          variant="sm"
                          className="btn-sm"
                          onClick={() => handleForcePasswordChange(user.userId)}
                          title="Remind to change password"
                        >
                          Send Reminder
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Card.Body>
        </Card>
      )}
    </>
  )
}

export default PasswordManagement
