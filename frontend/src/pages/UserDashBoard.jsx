import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import {
  Calendar,
  Scale,
  FolderOpen,
  Phone,
  Settings,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Building2,
  Video,
  X
} from 'lucide-react';
import CaseDocumentsVault from '../components/CaseDocumentsVault';
import CallHistory from '../components/CallHistory';
import { DashboardCardsSkeleton } from '../components/Skeleton';
import { API_URL } from '../config/env';
import { useCall } from '../context/useCall';
import '../styles/DashboardTheme.css';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const UserDashboard = () => {
  const [appointments, setAppointments] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('appointments');
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const navigate = useNavigate();
  const { startCall } = useCall();

  const user = useMemo(() => getStoredUser(), []);
  const token = localStorage.getItem('token');

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const config = { headers: { Authorization: `Bearer ${token}` } };

      const [apptRes, connRes] = await Promise.all([
        axios.get(`${API_URL}/api/appointments/my-appointments`, config).catch(() => ({ data: [] })),
        axios.get(`${API_URL}/api/connect/my-connections`, config).catch(() => ({ data: [] }))
      ]);

      setAppointments(Array.isArray(apptRes.data) ? apptRes.data : []);
      setConnections(Array.isArray(connRes.data) ? connRes.data : []);
    } catch (err) {
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token || !user) {
      navigate('/login');
      return;
    }
    fetchDashboardData();
  }, [token, user, fetchDashboardData, navigate]);

  const handleCancelAppointment = async (apptId) => {
    try {
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(
        `${API_URL}/api/appointments/status/${apptId}`,
        { status: 'cancelled' },
        config
      );
      setConfirmCancelId(null);
      setStatusMessage({ type: 'success', text: 'Appointment cancelled successfully.' });
      fetchDashboardData();
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      setConfirmCancelId(null);
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to cancel appointment'
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const getStatusClass = (status) => {
    if (status === 'confirmed') return 'is-confirmed';
    if (status === 'cancelled') return 'is-cancelled';
    return 'is-pending';
  };

  return (
    <main className="lr-dash-page">
      <div className="lr-dash-shell">
        <header className="lr-dash-hero">
          <div>
            <span className="lr-dash-eyebrow">
              <Scale size={13} /> Client Consultation Hub
            </span>
            <h1>Welcome, {user?.name || 'Client'}</h1>
            <p>
              Manage your booked legal consultations, active advocate connections, case vault, and
              WebRTC call records.
            </p>
          </div>

          <div className="lr-dash-hero-actions">
            <Link to="/edit-profile" className="lr-dash-btn-ghost">
              <Settings size={15} /> Edit Profile
            </Link>
            <Link to="/find-lawyers" className="lr-dash-btn-lime">
              <Plus size={16} /> Book Consultation
            </Link>
          </div>
        </header>

        {statusMessage.text && (
          <div
            role="status"
            className={`lr-dash-alert ${
              statusMessage.type === 'success' ? 'is-success' : 'is-error'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            ) : (
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="lr-dash-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'appointments'}
            className={`lr-dash-tab ${activeTab === 'appointments' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('appointments')}
          >
            <Calendar size={15} />
            <span>Appointments</span>
            <span className="lr-dash-tab-badge">{appointments.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'connections'}
            className={`lr-dash-tab ${activeTab === 'connections' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('connections')}
          >
            <Scale size={15} />
            <span>Connected Lawyers</span>
            <span className="lr-dash-tab-badge">{connections.length}</span>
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
            <span>Call History</span>
          </button>
        </div>

        {loading ? (
          <DashboardCardsSkeleton count={3} />
        ) : (
          <>
            {activeTab === 'appointments' &&
              (appointments.length === 0 ? (
                <div className="lr-dash-empty">
                  <div className="lr-dash-empty-circle">
                    <Calendar size={24} />
                  </div>
                  <h3>No Appointments Booked Yet</h3>
                  <p>Browse Bar-verified lawyers and book your first confidential consultation.</p>
                  <Link
                    to="/find-lawyers"
                    className="lr-dash-btn-lime"
                    style={{ marginTop: '6px' }}
                  >
                    Find a Lawyer
                  </Link>
                </div>
              ) : (
                <div className="lr-dash-grid">
                  {appointments.map((appt) => {
                    const lawyerName = appt.lawyer?.name || 'Legal Counsel';
                    const initial = lawyerName.trim().charAt(0).toUpperCase();
                    const isConfirming = confirmCancelId === appt._id;

                    return (
                      <article key={appt._id} className="lr-dash-card">
                        <div className="lr-dash-card-top">
                          <div className="lr-dash-peer-row">
                            <div className="lr-dash-avatar">{initial}</div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="lr-dash-card-title">{lawyerName}</h3>
                              <p className="lr-dash-card-sub">
                                {appt.lawyer?.specialization || 'General Legal Practice'}
                              </p>
                            </div>
                          </div>
                          <span className={`lr-status-badge ${getStatusClass(appt.status)}`}>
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
                              <strong>Time Slot:</strong> {appt.time}
                            </span>
                          </div>
                          {appt.lawyer?.city && (
                            <div className="lr-dash-meta-item">
                              <MapPin size={14} />
                              <span>
                                <strong>City:</strong> {appt.lawyer.city}
                              </span>
                            </div>
                          )}
                          {appt.lawyer?.officeAddress && (
                            <div className="lr-dash-meta-item">
                              <Building2 size={14} />
                              <span>
                                <strong>Office:</strong> {appt.lawyer.officeAddress}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="lr-dash-card-actions">
                          {appt.lawyer?._id && (
                            <Link
                              to={`/chat?receiverId=${appt.lawyer._id}&receiverName=${encodeURIComponent(
                                lawyerName
                              )}`}
                              className="lr-card-btn is-dark"
                            >
                              <MessageSquare size={14} /> Chat &amp; Docs
                            </Link>
                          )}

                          {appt.status !== 'cancelled' &&
                            (isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCancelAppointment(appt._id)}
                                  className="lr-card-btn is-danger"
                                >
                                  Confirm Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  className="lr-card-btn is-mint"
                                >
                                  Keep
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(appt._id)}
                                className="lr-card-btn is-danger"
                              >
                                <X size={14} /> Cancel
                              </button>
                            ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}

            {activeTab === 'connections' &&
              (connections.length === 0 ? (
                <div className="lr-dash-empty">
                  <div className="lr-dash-empty-circle">
                    <Scale size={24} />
                  </div>
                  <h3>No Connected Lawyers</h3>
                  <p>
                    Send connection requests from an advocate&apos;s profile to unlock E2EE chat and
                    calling.
                  </p>
                  <Link
                    to="/find-lawyers"
                    className="lr-dash-btn-lime"
                    style={{ marginTop: '6px' }}
                  >
                    Browse Directory
                  </Link>
                </div>
              ) : (
                <div className="lr-dash-grid">
                  {connections.map((lawyer) => {
                    const initial = (lawyer.name || 'L').trim().charAt(0).toUpperCase();
                    return (
                      <article key={lawyer._id} className="lr-dash-card">
                        <div className="lr-dash-card-top">
                          <div className="lr-dash-peer-row">
                            <div className="lr-dash-avatar">
                              {lawyer.profilePic ? (
                                <img src={lawyer.profilePic} alt={lawyer.name} />
                              ) : (
                                initial
                              )}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <h3 className="lr-dash-card-title">{lawyer.name}</h3>
                              <p className="lr-dash-card-sub">{lawyer.email}</p>
                            </div>
                          </div>
                          <span className="lr-status-badge is-confirmed">
                            {lawyer.role || 'lawyer'}
                          </span>
                        </div>

                        <div className="lr-dash-card-actions">
                          <Link
                            to={`/chat?receiverId=${lawyer._id}&receiverName=${encodeURIComponent(
                              lawyer.name
                            )}`}
                            className="lr-card-btn is-dark"
                          >
                            <MessageSquare size={14} /> Open Chat
                          </Link>
                          <button
                            type="button"
                            className="lr-card-btn is-mint"
                            onClick={() =>
                              startCall({
                                to: lawyer._id,
                                peerName: lawyer.name,
                                callType: 'video'
                              })
                            }
                          >
                            <Video size={14} /> Video Call
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}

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
          </>
        )}
      </div>
    </main>
  );
};

export default UserDashboard;
