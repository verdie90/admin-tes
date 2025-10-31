'use client'
import PageTitle from '@/components/PageTitle'
import { Card, Col, Row, Button, Alert, Spinner, Badge, Modal } from 'react-bootstrap'
import { useState, useEffect } from 'react'
import { useSessionManagement } from '@/hooks/useSessionManagement'
import { useSessionContext } from '@/context/useSessionContext'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { Session } from '@/lib/firestore/sessionService'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import advancedFormat from 'dayjs/plugin/advancedFormat'

dayjs.extend(relativeTime)
dayjs.extend(advancedFormat)

const SessionSettingsPage = () => {
  const { userId, sessionId } = useSessionContext()
  const [showTerminateModal, setShowTerminateModal] = useState(false)
  const [showTerminateAllModal, setShowTerminateAllModal] = useState(false)
  const [showTerminateOtherModal, setShowTerminateOtherModal] = useState(false)
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [terminating, setTerminating] = useState(false)

  const { sessions, currentSession, loading, error, terminateSessionFunc, terminateAllSessionsFunc, terminateOtherSessionsFunc } = useSessionManagement(userId, sessionId)

  const handleTerminateSession = async (session: Session) => {
    setSelectedSession(session)
    setShowTerminateModal(true)
  }

  const confirmTerminateSession = async () => {
    if (!selectedSession) return

    try {
      setTerminating(true)
      await terminateSessionFunc(selectedSession.id!)
      toast.success(`Session on ${selectedSession.deviceName} terminated successfully`)
      setShowTerminateModal(false)
      setSelectedSession(null)
    } catch (err) {
      toast.error('Failed to terminate session')
    } finally {
      setTerminating(false)
    }
  }

  const confirmTerminateAllSessions = async () => {
    try {
      setTerminating(true)
      await terminateAllSessionsFunc()
      toast.success('All sessions terminated. You will be logged out.')
      setShowTerminateAllModal(false)
    } catch (err) {
      toast.error('Failed to terminate all sessions')
    } finally {
      setTerminating(false)
    }
  }

  const confirmTerminateOtherSessions = async () => {
    try {
      setTerminating(true)
      await terminateOtherSessionsFunc()
      toast.success('Other sessions terminated successfully')
      setShowTerminateOtherModal(false)
    } catch (err) {
      toast.error('Failed to terminate other sessions')
    } finally {
      setTerminating(false)
    }
  }

  const getDeviceIcon = (deviceType: Session['deviceType']): string => {
    switch (deviceType) {
      case 'mobile':
        return 'ri:smartphone-line'
      case 'tablet':
        return 'ri:tablet-line'
      case 'desktop':
        return 'ri:computer-line'
      default:
        return 'ri:device-line'
    }
  }

  const getDeviceColor = (deviceType: Session['deviceType']): string => {
    switch (deviceType) {
      case 'mobile':
        return 'info'
      case 'tablet':
        return 'warning'
      case 'desktop':
        return 'success'
      default:
        return 'secondary'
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
      <PageTitle title="Session Management" subTitle="Manage your active sessions and devices" />

      {error && (
        <Alert variant="danger" dismissible onClose={() => {}}>
          {error}
        </Alert>
      )}

      <Row>
        <Col lg={12}>
          {/* Current Device Card */}
          {currentSession && (
            <Card className="mb-4 border-success border-2">
              <Card.Body>
                <div className="d-flex align-items-start justify-content-between">
                  <div className="d-flex align-items-start gap-3 flex-grow-1">
                    <div className="text-center">
                      <IconifyIcon
                        icon={getDeviceIcon(currentSession.deviceType)}
                        className={`fs-32 text-${getDeviceColor(currentSession.deviceType)}`}
                      />
                    </div>
                    <div className="flex-grow-1">
                      <div className="d-flex align-items-center gap-2 mb-2">
                        <h5 className="mb-0">{currentSession.deviceName}</h5>
                        <Badge bg="success">Current Device</Badge>
                      </div>
                      <div className="row g-2">
                        <div className="col-auto">
                          <small className="text-muted">
                            <strong>IP Address:</strong> {currentSession.ipAddress}
                          </small>
                        </div>
                        <div className="col-auto">
                          <small className="text-muted">
                            <strong>Location:</strong> {currentSession.location}
                          </small>
                        </div>
                        <div className="col-auto">
                          <small className="text-muted">
                            <strong>Last Active:</strong> {dayjs(currentSession.lastActivity).fromNow()}
                          </small>
                        </div>
                      </div>
                      <div className="row g-2 mt-2">
                        <div className="col-auto">
                          <small className="text-muted">
                            <strong>Created:</strong> {dayjs(currentSession.createdAt).format('lll')}
                          </small>
                        </div>
                        <div className="col-auto">
                          <small className="text-muted">
                            <strong>Status:</strong> {currentSession.isActive ? 'Active' : 'Inactive'}
                          </small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Card.Body>
            </Card>
          )}

          {/* Quick Actions */}
          <Card className="mb-4">
            <Card.Header className="bg-light">
              <h5 className="mb-0">Quick Actions</h5>
            </Card.Header>
            <Card.Body>
              <div className="d-flex gap-2 flex-wrap">
                <Button
                  variant="warning"
                  onClick={() => setShowTerminateOtherModal(true)}
                  disabled={sessions.length <= 1}
                >
                  <IconifyIcon icon="ri:logout-box-line" className="me-2" />
                  Logout Other Sessions
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setShowTerminateAllModal(true)}
                >
                  <IconifyIcon icon="ri:shut-down-line" className="me-2" />
                  Logout All Sessions
                </Button>
              </div>
              {sessions.length <= 1 && (
                <Alert variant="info" className="mt-3 mb-0">
                  <small>You only have one active session. The "Logout Other Sessions" button will be available when you have multiple sessions.</small>
                </Alert>
              )}
            </Card.Body>
          </Card>

          {/* Active Sessions List */}
          <Card>
            <Card.Header className="bg-light">
              <h5 className="mb-0">
                Active Sessions ({sessions.length})
              </h5>
            </Card.Header>
            <Card.Body>
              {sessions.length === 0 ? (
                <Alert variant="info" className="mb-0">
                  No active sessions found.
                </Alert>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Device</th>
                        <th>IP Address</th>
                        <th>Location</th>
                        <th>Last Active</th>
                        <th>Created</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((session) => (
                        <tr key={session.id}>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <IconifyIcon
                                icon={getDeviceIcon(session.deviceType)}
                                className={`fs-20 text-${getDeviceColor(session.deviceType)}`}
                              />
                              <div>
                                <p className="mb-0 fw-medium">{session.deviceName}</p>
                                <small className="text-muted">{session.deviceType}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <small className="text-monospace">{session.ipAddress}</small>
                          </td>
                          <td>
                            <small>{session.location}</small>
                          </td>
                          <td>
                            <small>{dayjs(session.lastActivity).fromNow()}</small>
                          </td>
                          <td>
                            <small>{dayjs(session.createdAt).format('lll')}</small>
                          </td>
                          <td>
                            <Badge bg={session.isActive ? 'success' : 'secondary'}>
                              {session.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td>
                            {session.id === sessionId ? (
                              <Badge bg="success">Current</Badge>
                            ) : (
                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => handleTerminateSession(session)}
                                disabled={terminating}
                              >
                                <IconifyIcon icon="ri:logout-box-line" className="me-1" />
                                Logout
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Terminate Session Modal */}
      <Modal show={showTerminateModal} onHide={() => !terminating && setShowTerminateModal(false)}>
        <Modal.Header closeButton={!terminating}>
          <Modal.Title>Terminate Session</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedSession && (
            <>
              <p>Are you sure you want to logout this session?</p>
              <Alert variant="warning">
                <strong>Device:</strong> {selectedSession.deviceName}
                <br />
                <strong>IP Address:</strong> {selectedSession.ipAddress}
                <br />
                <strong>Location:</strong> {selectedSession.location}
              </Alert>
              <p className="text-muted small mb-0">The user on this device will be automatically logged out.</p>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowTerminateModal(false)} disabled={terminating}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={confirmTerminateSession}
            disabled={terminating}
          >
            {terminating ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Terminating...
              </>
            ) : (
              <>
                <IconifyIcon icon="ri:logout-box-line" className="me-2" />
                Confirm Logout
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Terminate All Sessions Modal */}
      <Modal show={showTerminateAllModal} onHide={() => !terminating && setShowTerminateAllModal(false)}>
        <Modal.Header closeButton={!terminating}>
          <Modal.Title>Logout All Sessions</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert variant="danger">
            <strong>Warning!</strong> You are about to logout from all devices including the current one.
          </Alert>
          <p>This action will:</p>
          <ul>
            <li>Terminate all active sessions</li>
            <li>Log you out from all devices</li>
            <li>Require you to login again</li>
          </ul>
          <p className="text-muted small mb-0">This action is useful for security purposes if you suspect unauthorized access.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowTerminateAllModal(false)} disabled={terminating}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={confirmTerminateAllSessions}
            disabled={terminating}
          >
            {terminating ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Logging Out...
              </>
            ) : (
              <>
                <IconifyIcon icon="ri:shut-down-line" className="me-2" />
                Confirm Logout All
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Terminate Other Sessions Modal */}
      <Modal show={showTerminateOtherModal} onHide={() => !terminating && setShowTerminateOtherModal(false)}>
        <Modal.Header closeButton={!terminating}>
          <Modal.Title>Logout Other Sessions</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Are you sure you want to logout from all other sessions?</p>
          <Alert variant="info">
            <strong>This will:</strong>
            <ul className="mb-0 mt-2">
              <li>Keep your current session active</li>
              <li>Terminate all other sessions ({Math.max(0, sessions.length - 1)} session{sessions.length - 1 !== 1 ? 's' : ''})</li>
              <li>Log out other devices</li>
            </ul>
          </Alert>
          <p className="text-muted small mb-0">The current device will remain logged in.</p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowTerminateOtherModal(false)} disabled={terminating}>
            Cancel
          </Button>
          <Button
            variant="warning"
            onClick={confirmTerminateOtherSessions}
            disabled={terminating}
          >
            {terminating ? (
              <>
                <Spinner animation="border" size="sm" className="me-2" />
                Logging Out...
              </>
            ) : (
              <>
                <IconifyIcon icon="ri:logout-box-line" className="me-2" />
                Confirm Logout
              </>
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}

export default SessionSettingsPage
