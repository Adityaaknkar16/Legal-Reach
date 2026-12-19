import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import {
  Scale,
  Settings,
  Inbox,
  Calendar,
  Clock,
  Check,
  X,
  MessageSquare,
  Users,
  Phone,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Video,
  Mail,
  Search,
  ShieldCheck,
  MapPin,
  Briefcase,
  BellRing
} from 'lucide-react';
import { API_URL } from '../config/env';
import { initSocket } from '../utils/socket';
import { useCall } from '../context/useCall';
import { useToast } from '../context/useToast';
import CaseDocumentsVault from '../components/CaseDocumentsVault';
import CallHistory from '../components/CallHistory';
import { LawyerDashboardSkeleton } from '../components/Skeleton';
import '../styles/DashboardTheme.css';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const LawyerDashboard = () => {
  const [requests, setRequests] = useState([]);
  const [clients, setClients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [apptFilter, setApptFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const navigate = useNavigate();
  const { startCall } = useCall();
  const toast = useToast();
  const user = useMemo(() => getStoredUser(), []);

  useEffect(() => {
    if (user?.role && user.role !== 'lawyer') {
      navigate(user.role === 'admin' ? '/admin-panel' : '/user-dashboard', { replace: true });
      return;
    }
    const token = localStorage.getItem('token');
    if (user && token) {
      initSocket(token);
    }
  }, [user, navigate]);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const config = { headers: { Authorization: `Bearer ${token}` } };

      const [reqResponse, clientResponse, apptResponse] = await Promise.all([
        axios.get(`${API_URL}/api/connect/pending`, config),
        axios.get(`${API_URL}/api/connect/my-connections`, config),
        axios.get(`${API_URL}/api/appointments/my-appointments`, config)
      ]);

      setRequests(Array.isArray(reqResponse.data) ? reqResponse.data : []);
      setClients(Array.isArray(clientResponse.data) ? clientResponse.data : []);
      setAppointments(Array.isArray(apptResponse.data) ? apptResponse.data : []);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      console.error('Error fetching dashboard:', err);
      setError(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleAccept = async (id) => {
    try {
      setError(null);
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_URL}/api/connect/accept/${id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRequests((prev) => prev.filter((req) => req._id !== id));
      const clientResponse = await axios.get(`${API_URL}/api/connect/my-connections`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setClients(Array.isArray(clientResponse.data) ? clientResponse.data : []);
      setSuccess('Request accepted! You can now chat and call with this client.');
      setTimeout(() => setSuccess(null), 3500);
    } catch (err) {
      console.error('Accept error:', err);
      setError(err.response?.data?.message || 'Failed to accept request');
    }
  };

  const handleReject = (id) => {
    const removedReq = requests.find((r) => r._id === id);
    if (!removedReq) return;
    setError(null);
    setRequests((prev) => prev.filter((req) => req._id !== id));

    toast?.showUndo({
      message: `Declined request from ${removedReq.sender?.name || 'client'}`,
      onUndo: () => {
        setRequests((prev) => [removedReq, ...prev.filter((r) => r._id !== id)]);
      },
      onCommit: async () => {
        try {
          const token = localStorage.getItem('token');
          await axios.put(
            `${API_URL}/api/connect/reject/${id}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
        } catch (err) {
          console.error('Reject error:', err);
          setRequests((prev) => [removedReq, ...prev.filter((r) => r._id !== id)]);
          setError(err.response?.data?.message || 'Failed to decline request');
        }
      }
    });
  };

  const handleAppointmentStatus = async (apptId, status) => {
    const targetAppt = appointments.find((a) => a._id === apptId);
    const prevStatus = targetAppt?.status || 'pending';

    if (status === 'cancelled' && targetAppt) {
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? { ...a, status: 'cancelled' } : a)));
      toast?.showUndo({
        message: 'Consultation declined',
        onUndo: () => {
          setAppointments((prev) => prev.map((a) => (a._id === apptId ? { ...a, status: prevStatus } : a)));
        },
        onCommit: async () => {
          try {
            const token = localStorage.getItem('token');
            await axios.put(
              `${API_URL}/api/appointments/status/${apptId}`,
              { status: 'cancelled' },
              { headers: { Authorization: `Bearer ${token}` } }
            );
          } catch (err) {
            setAppointments((prev) => prev.map((a) => (a._id === apptId ? { ...a, status: prevStatus } : a)));
            setError(err.response?.data?.message || 'Failed to decline appointment');
          }
        }
      });
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_URL}/api/appointments/status/${apptId}`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAppointments((prev) => prev.map((a) => (a._id === apptId ? { ...a, status } : a)));
      setSuccess(`Appointment ${status}!`);
      setTimeout(() => setSuccess(null), 3500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update appointment');
      setTimeout(() => setError(null), 3500);
    }
  };

  const pendingApptCount = useMemo(
    () => appointments.filter((a) => (a.status || 'pending') === 'pending').length,
    [appointments]
  );

  const confirmedApptCount = useMemo(
    () => appointments.filter((a) => a.status === 'confirmed').length,
    [appointments]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((req) =>
      [req.sender?.name, req.sender?.email]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [requests, searchQuery]);

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((appt) => {
      const status = appt.status || 'pending';
      if (apptFilter !== 'all' && status !== apptFilter) return false;
      if (!q) return true;
      return [appt.client?.name, appt.client?.email, appt.date, appt.time, appt.client?.phone]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [appointments, searchQuery, apptFilter]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) =>
      [c.name, c.email, c.phone].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [clients, searchQuery]);

  const urgentActionCount = requests.length + pendingApptCount;

  if (loading) {
    return (
      <div className="lr-dash-page">
        <div className="lr-dash-shell">
          <LawyerDashboardSkeleton />
        </div>
      </div>
    );
  }

  return (
    <main className="lr-dash-page">
      <div className="lr-dash-shell">
        <header className="lr-dash-hero">
          <div>
            <span className="lr-dash-eyebrow">
              <Scale size={13} /> Advocate Practice Workspace
            </span>
            <h1>Welcome, {user?.name || 'Advocate'}</h1>
            <p>
              Review incoming client requests, manage your schedule, and handle encrypted
              consultations.
            </p>
            <div className="lr-dash-hero-badges">
              <span
                className={`lr-dash-hero-chip ${
                  user?.isVerified || user?.verificationStatus === 'approved' ? 'is-verified' : ''
                }`}
              >
                <ShieldCheck size={13} />
                {user?.isVerified || user?.verificationStatus === 'approved'
                  ? 'Bar Verified Advocate'
                  : 'Advocate Account'}
              </span>
              {user?.specialization && (
                <span className="lr-dash-hero-chip">
                  <Briefcase size={13} /> {user.specialization}
                </span>
              )}
              {user?.city && (
                <span className="lr-dash-hero-chip">
                  <MapPin size={13} /> {user.city}
                </span>
              )}
            </div>
          </div>

          <div className="lr-dash-hero-actions">
            <Link to="/edit-profile" className="btn fx-97 is-light is-sm">
              <span className="btn-label">
                <Settings size={15} /> Edit Profile &amp; Bio
              </span>
            </Link>
            <Link to="/service" className="btn fx-97 is-light is-sm">
              <span className="btn-label">
                <Users size={15} /> Practice Desk
              </span>
            </Link>
            <Link to="/chat" className="btn fx-97 is-burgundy is-sm">
              <span className="btn-label">
                <MessageSquare size={15} /> Open Messages
              </span>
            </Link>
          </div>
        </header>

        <section className="lr-dash-kpis" aria-label="Practice overview metrics">
          <button
            type="button"
            className={`lr-dash-kpi-tile ${urgentActionCount > 0 ? 'is-highlight' : ''}`}
            onClick={() => {
              setActiveTab('overview');
              setApptFilter('pending');
            }}
          >
            <div>
              <div className="lr-dash-kpi-label">Needs Your Response</div>
              <div className="lr-dash-kpi-value">{urgentActionCount}</div>
            </div>
            <div className="lr-dash-kpi-icon">
              <BellRing size={20} />
            </div>
          </button>

          <button
            type="button"
            className="lr-dash-kpi-tile"
            onClick={() => {
              setActiveTab('overview');
              setApptFilter('confirmed');
            }}
          >
            <div>
              <div className="lr-dash-kpi-label">Confirmed Sessions</div>
              <div className="lr-dash-kpi-value">{confirmedApptCount}</div>
            </div>
            <div className="lr-dash-kpi-icon">
              <CheckCircle2 size={20} />
            </div>
          </button>

          <button
            type="button"
            className="lr-dash-kpi-tile"
            onClick={() => {
              setActiveTab('overview');
              setApptFilter('all');
            }}
          >
            <div>
              <div className="lr-dash-kpi-label">Total Bookings</div>
              <div className="lr-dash-kpi-value">{appointments.length}</div>
            </div>
            <div className="lr-dash-kpi-icon">
              <Calendar size={20} />
            </div>
          </button>

          <button
            type="button"
            className="lr-dash-kpi-tile"
            onClick={() => setActiveTab('clients')}
          >
            <div>
              <div className="lr-dash-kpi-label">Connected Clients</div>
              <div className="lr-dash-kpi-value">{clients.length}</div>
            </div>
            <div className="lr-dash-kpi-icon">
              <Users size={20} />
            </div>
          </button>
        </section>

        {error && (
          <div role="alert" className="lr-dash-alert is-error">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div role="status" className="lr-dash-alert is-success">
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        <div className="lr-dash-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            className={`lr-dash-tab ${activeTab === 'overview' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <Inbox size={15} />
            <span>Requests &amp; Consultations</span>
            <span className="lr-dash-tab-badge">{requests.length + appointments.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clients'}
            className={`lr-dash-tab ${activeTab === 'clients' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('clients')}
          >
            <Users size={15} />
            <span>Connected Clients</span>
            <span className="lr-dash-tab-badge">{clients.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vault'}
            className={`lr-dash-tab ${activeTab === 'vault' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('vault')}
          >
            <FolderOpen size={15} />
            <span>Case Documents Vault</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calls'}
            className={`lr-dash-tab ${activeTab === 'calls' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('calls')}
          >
            <Phone size={15} />
            <span>Call Logs</span>
          </button>
        </div>

        {activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            <div className="lr-dash-toolbar">
              <div className="lr-dash-search-wrap">
                <Search size={15} className="lr-dash-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="lr-dash-search-input"
                  placeholder="Search clients, dates, or email..."
                  aria-label="Filter requests and appointments"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="lr-dash-filter-pills" role="group" aria-label="Filter appointments by status">
                {[
                  { key: 'all', label: `All (${appointments.length})` },
                  { key: 'pending', label: `Pending (${pendingApptCount})` },
                  { key: 'confirmed', label: `Confirmed (${confirmedApptCount})` },
                  { key: 'cancelled', label: 'Cancelled' }
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`lr-dash-filter-pill ${apptFilter === f.key ? 'is-active' : ''}`}
                    onClick={() => setApptFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <section aria-labelledby="req-section-heading">
              <h2
                id="req-section-heading"
                style={{
                  margin: '0 0 14px',
                  fontSize: '19px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Inbox size={19} color="#166534" /> Incoming Connection Requests ({filteredRequests.length})
              </h2>

              {filteredRequests.length === 0 ? (
                <div className="lr-dash-empty" style={{ padding: '36px 20px' }}>
                  <h3>
                    {searchQuery.trim()
                      ? 'No matching requests found'
                      : 'No pending requests'}
                  </h3>
                  <p>
                    You&apos;re all caught up. New consultation requests from clients will appear
                    here.
                  </p>
                </div>
              ) : (
                <div className="lr-dash-grid">
                  {filteredRequests.map((req) => {
                    const senderName = req.sender?.name || 'New Client';
                    const initial = senderName.trim().charAt(0).toUpperCase();
                    return (
                      <article key={req._id} className="lr-dash-card">
                        <div className="lr-dash-card-top">
                          <div className="lr-dash-peer-row">
                            <div className="lr-dash-avatar">{initial}</div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="lr-dash-card-title">{senderName}</h3>
                              <p className="lr-dash-card-sub">{req.sender?.email}</p>
                            </div>
                          </div>
                          <span className="lr-status-badge is-pending">Pending</span>
                        </div>

                        <div className="lr-dash-card-actions">
                          <button
                            type="button"
                            onClick={() => handleAccept(req._id)}
                            className="lr-card-btn is-accept"
                          >
                            <Check size={14} /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(req._id)}
                            className="lr-card-btn is-danger"
                          >
                            <X size={14} /> Decline
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section aria-labelledby="appt-section-heading">
              <h2
                id="appt-section-heading"
                style={{
                  margin: '0 0 14px',
                  fontSize: '19px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Calendar size={19} color="#166534" /> Scheduled Consultations ({filteredAppointments.length})
              </h2>

              {filteredAppointments.length === 0 ? (
                <div className="lr-dash-empty" style={{ padding: '36px 20px' }}>
                  <h3>
                    {appointments.length === 0
                      ? 'No consultation appointments booked yet'
                      : 'No consultations match this filter'}
                  </h3>
                  <p>Clients who book time slots on your profile appear here.</p>
                </div>
              ) : (
                <div className="lr-dash-grid">
                  {filteredAppointments.map((appt) => {
                    const clientName = appt.client?.name || 'Client';
                    const initial = clientName.trim().charAt(0).toUpperCase();
                    const badgeClass =
                      appt.status === 'confirmed'
                        ? 'is-confirmed'
                        : appt.status === 'cancelled'
                          ? 'is-cancelled'
                          : 'is-pending';

                    return (
                      <article key={appt._id} className="lr-dash-card">
                        <div className="lr-dash-card-top">
                          <div className="lr-dash-peer-row">
                            <div className="lr-dash-avatar">{initial}</div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="lr-dash-card-title">{clientName}</h3>
                              <p className="lr-dash-card-sub">{appt.client?.email}</p>
                            </div>
                          </div>
                          <span className={`lr-status-badge ${badgeClass}`}>
                            {appt.status || 'pending'}
                          </span>
                        </div>

                        <div className="lr-dash-meta-box">
                          <div className="lr-dash-meta-item">
                            <Calendar size={14} />
                            <span>
                              <strong>Date:</strong> {appt.date}
                            </span>
                          </div>
                          <div className="lr-dash-meta-item">
                            <Clock size={14} />
                            <span>
                              <strong>Slot:</strong> {appt.time}
                            </span>
                          </div>
                          {appt.client?.phone && (
                            <div className="lr-dash-meta-item">
                              <Phone size={14} />
                              <span>
                                <strong>Phone:</strong> {appt.client.phone}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="lr-dash-card-actions">
                          {appt.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleAppointmentStatus(appt._id, 'confirmed')}
                                className="lr-card-btn is-accept"
                              >
                                <Check size={14} /> Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAppointmentStatus(appt._id, 'cancelled')}
                                className="lr-card-btn is-danger"
                              >
                                <X size={14} /> Decline
                              </button>
                            </>
                          )}
                          {appt.status === 'confirmed' && appt.client?._id && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/chat?receiverId=${appt.client._id}&receiverName=${encodeURIComponent(
                                      clientName
                                    )}`
                                  )
                                }
                                className="lr-card-btn is-dark"
                              >
                                <MessageSquare size={14} /> Message
                              </button>
                              <button
                                type="button"
                                className="lr-card-btn is-mint"
                                onClick={() =>
                                  startCall({
                                    to: appt.client._id,
                                    peerName: clientName,
                                    callType: 'video'
                                  })
                                }
                              >
                                <Video size={14} /> Video
                              </button>
                              <button
                                type="button"
                                className="lr-card-btn is-mint"
                                onClick={() =>
                                  startCall({
                                    to: appt.client._id,
                                    peerName: clientName,
                                    callType: 'audio'
                                  })
                                }
                              >
                                <Phone size={14} /> Audio
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'clients' && (
          <div>
            {clients.length > 0 && (
              <div className="lr-dash-toolbar">
                <div className="lr-dash-search-wrap">
                  <Search size={15} className="lr-dash-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="lr-dash-search-input"
                    placeholder="Search connected clients by name or email..."
                    aria-label="Filter connected clients"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            )}

            {filteredClients.length === 0 ? (
              <div className="lr-dash-empty">
                <div className="lr-dash-empty-circle">
                  <Users size={24} />
                </div>
                <h3>
                  {clients.length === 0 ? 'No connected clients yet' : 'No matching clients found'}
                </h3>
                <p>Accepted client requests appear here with instant chat and WebRTC calling.</p>
              </div>
            ) : (
              <div className="lr-dash-grid">
                {filteredClients.map((client) => {
                  const initial = (client.name || 'C').trim().charAt(0).toUpperCase();
                  return (
                    <article key={client._id} className="lr-dash-card">
                      <div className="lr-dash-card-top">
                        <div className="lr-dash-peer-row">
                          <div className="lr-dash-avatar">{initial}</div>
                          <div style={{ minWidth: 0 }}>
                            <h3 className="lr-dash-card-title">{client.name}</h3>
                            <p
                              className="lr-dash-card-sub"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Mail size={12} /> {client.email}
                            </p>
                          </div>
                        </div>
                        <span className="lr-status-badge is-confirmed">Connected</span>
                      </div>

                      <div className="lr-dash-card-actions">
                        <Link
                          to={`/chat?receiverId=${client._id}&receiverName=${encodeURIComponent(
                            client.name
                          )}`}
                          className="lr-card-btn is-dark"
                        >
                          <MessageSquare size={14} /> Chat
                        </Link>
                        <button
                          type="button"
                          className="lr-card-btn is-mint"
                          onClick={() =>
                            startCall({
                              to: client._id,
                              peerName: client.name,
                              callType: 'video'
                            })
                          }
                        >
                          <Video size={14} /> Video
                        </button>
                        <button
                          type="button"
                          className="lr-card-btn is-mint"
                          onClick={() =>
                            startCall({
                              to: client._id,
                              peerName: client.name,
                              callType: 'audio'
                            })
                          }
                        >
                          <Phone size={14} /> Audio
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'vault' && (
          <div className="lr-dash-panel-card">
            <CaseDocumentsVault currentUserId={user?._id} />
          </div>
        )}

        {activeTab === 'calls' && (
          <div className="lr-dash-panel-card">
            <CallHistory currentUserId={user?._id} />
          </div>
        )}
      </div>
    </main>
  );
};

export default LawyerDashboard;
