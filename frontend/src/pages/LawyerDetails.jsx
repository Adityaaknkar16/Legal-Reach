import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Clock,
  Send,
  MapPin,
  Briefcase,
  Award,
  Building2,
  Phone,
  Mail,
  Lock,
  Video,
  MessageSquare,
  Scale
} from 'lucide-react';
import { LawyerDetailsSkeleton } from '../components/Skeleton';
import CalendarPicker from '../components/common/CalendarPicker';
import { API_URL } from '../config/env';
import { useCall } from '../context/useCall';
import './LawyerDetails.css';

const TIME_SLOTS = [
  { value: '10:00 AM', label: '10:00 AM – 11:00 AM' },
  { value: '02:00 PM', label: '02:00 PM – 03:00 PM' },
  { value: '05:00 PM', label: '05:00 PM – 06:00 PM' }
];

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const LawyerDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { startCall } = useCall();

  const [lawyer, setLawyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('none');
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [connecting, setConnecting] = useState(false);
  const [booking, setBooking] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  const currentUser = getStoredUser();
  const currentUserId = currentUser?._id || '';
  const token = localStorage.getItem('token');
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const fetchLawyerDetails = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/api/auth/lawyers`);
      const list = Array.isArray(response.data) ? response.data : [];
      const foundLawyer = list.find((l) => l._id === id) || null;
      setLawyer(foundLawyer);

      if (foundLawyer && token && currentUserId !== foundLawyer._id) {
        axios
          .get(`${API_URL}/api/connect/status/${foundLawyer._id}`, {
            headers: { Authorization: `Bearer ${token}` }
          })
          .then((res) => {
            if (res.data?.status) setConnectionStatus(res.data.status);
          })
          .catch(() => {});
      }
    } catch (error) {
      console.error('Error fetching lawyer details:', error);
    } finally {
      setLoading(false);
    }
  }, [id, token, currentUserId]);

  useEffect(() => {
    fetchLawyerDetails();
  }, [fetchLawyerDetails]);

  const handleConnect = async () => {
    if (!currentUser || !token) {
      setStatusMessage({
        type: 'error',
        text: 'Please log in to connect with lawyers. Redirecting...'
      });
      setTimeout(() => navigate('/login'), 1500);
      return;
    }

    try {
      setConnecting(true);
      setStatusMessage({ type: '', text: '' });
      await axios.post(
        `${API_URL}/api/connect/send`,
        { receiverId: lawyer._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setConnectionStatus('pending');
      setStatusMessage({
        type: 'success',
        text: 'Connection request sent successfully! You will be notified once accepted.'
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 5000);
    } catch (error) {
      setStatusMessage({
        type: 'error',
        text: error.response?.data?.message || 'Error sending connection request'
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleBooking = async (e) => {
    e.preventDefault();
    if (!currentUser || !token) {
      setStatusMessage({
        type: 'error',
        text: 'Please log in to book a consultation! Redirecting...'
      });
      setTimeout(() => navigate('/login'), 1500);
      return;
    }

    if (!date || !time) {
      setStatusMessage({
        type: 'error',
        text: 'Please select both a consultation date and time slot.'
      });
      return;
    }

    try {
      setBooking(true);
      setStatusMessage({ type: '', text: '' });
      await axios.post(
        `${API_URL}/api/appointments/book`,
        { lawyerId: lawyer._id, date, time },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setStatusMessage({
        type: 'success',
        text: 'Consultation booked successfully! Redirecting to your dashboard...'
      });
      setTimeout(() => {
        navigate('/user-dashboard');
      }, 1600);
    } catch (error) {
      console.error('Booking error:', error);
      setStatusMessage({
        type: 'error',
        text: error.response?.data?.message || 'Failed to book appointment'
      });
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="lr-details-page">
        <div className="lr-details-shell">
          <LawyerDetailsSkeleton />
        </div>
      </div>
    );
  }

  if (!lawyer) {
    return (
      <main className="lr-details-page">
        <div className="lr-not-found-card">
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: '#e8f1ec',
              color: '#166534',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Scale size={24} />
          </div>
          <h2 style={{ margin: 0 }}>Lawyer profile not found</h2>
          <p style={{ margin: 0, color: '#55605a', fontSize: '14.5px' }}>
            This advocate profile may be pending review or unavailable.
          </p>
          <Link to="/find-lawyers" className="lr-back-pill" style={{ marginTop: '8px' }}>
            <ArrowLeft size={15} /> Back to Verified Directory
          </Link>
        </div>
      </main>
    );
  }

  const initial = (lawyer.name || 'L').trim().charAt(0).toUpperCase();
  const isSelfProfile = currentUser?._id === lawyer._id;
  const expDisplay =
    lawyer.experience !== undefined &&
    lawyer.experience !== null &&
    String(lawyer.experience).trim()
      ? `${lawyer.experience}${
          String(lawyer.experience).toLowerCase().includes('year') ? '' : ' years'
        }`
      : 'Not specified';

  return (
    <main className="lr-details-page">
      <div className="lr-details-shell">
        <Link to="/find-lawyers" className="lr-back-pill">
          <ArrowLeft size={15} /> Back to Lawyers
        </Link>

        <header className="lr-profile-hero">
          <div className="lr-profile-hero-left">
            <div className="lr-profile-avatar-lg">
              {lawyer.profilePic ? <img src={lawyer.profilePic} alt={lawyer.name} /> : initial}
            </div>

            <div style={{ minWidth: 0 }}>
              <h1 className="lr-profile-name">{lawyer.name}</h1>

              <div className="lr-profile-badges">
                <span className="lr-hero-spec-badge">
                  {lawyer.specialization || 'General Practice'}
                </span>
                <span className="lr-hero-verified-badge">
                  <ShieldCheck size={14} /> Bar Verified Advocate
                </span>
              </div>

              <div className="lr-hero-meta-row">
                {lawyer.city && (
                  <span className="lr-hero-meta-item">
                    <MapPin size={14} color="#cff83e" /> {lawyer.city}
                  </span>
                )}
                <span className="lr-hero-meta-item">
                  <Briefcase size={14} color="#cff83e" /> {expDisplay}
                </span>
                {lawyer.barCouncilRegNumber && (
                  <span className="lr-hero-meta-item">
                    <Award size={14} color="#cff83e" /> {lawyer.barCouncilRegNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          {!isSelfProfile && (
            <div className="lr-profile-hero-actions">
              {connectionStatus === 'accepted' ? (
                <>
                  <Link
                    to={`/chat?receiverId=${lawyer._id}&receiverName=${encodeURIComponent(lawyer.name)}`}
                    className="lr-hero-primary-btn"
                  >
                    <MessageSquare size={16} /> Message Advocate
                  </Link>
                  <button
                    type="button"
                    className="lr-hero-secondary-btn"
                    onClick={() =>
                      startCall({
                        to: lawyer._id,
                        peerName: lawyer.name,
                        callType: 'video'
                      })
                    }
                  >
                    <Video size={16} /> Video Call
                  </button>
                </>
              ) : connectionStatus === 'pending' ? (
                <span className="lr-hero-pending-pill">
                  <Clock size={15} /> Connection Request Pending
                </span>
              ) : (
                <button
                  type="button"
                  className="lr-hero-primary-btn"
                  onClick={handleConnect}
                  disabled={connecting}
                >
                  <Send size={15} />
                  {connecting ? 'Sending Request...' : 'Send Connection Request'}
                </button>
              )}
            </div>
          )}
        </header>

        {statusMessage.text && (
          <div
            role="status"
            className={`lr-details-alert ${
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

        <div className="lr-details-grid">
          <div className="lr-details-main-col">
            <section className="lr-info-card" aria-labelledby="about-advocate-heading">
              <h2 id="about-advocate-heading" className="lr-card-heading">
                <Scale size={19} color="#166534" /> About &amp; Practice Overview
              </h2>
              <p className="lr-bio-copy">
                {lawyer.bio ||
                  'Verified LegalReach advocate available for legal consultation, document review, and case representation.'}
              </p>
            </section>

            <section className="lr-info-card" aria-labelledby="credentials-heading">
              <h2 id="credentials-heading" className="lr-card-heading">
                <Award size={19} color="#166534" /> Verified Credentials
              </h2>

              <div className="lr-cred-grid">
                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <Award size={12} /> Bar Council Registration
                  </span>
                  <span className="lr-cred-value">
                    {lawyer.barCouncilRegNumber || 'Not provided'}
                  </span>
                </div>

                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <ShieldCheck size={12} /> State Bar Council
                  </span>
                  <span className="lr-cred-value">
                    {lawyer.stateBarCouncil || 'Not provided'}
                  </span>
                </div>

                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <Calendar size={12} /> Year of Enrollment
                  </span>
                  <span className="lr-cred-value">
                    {lawyer.yearOfEnrollment || 'Not provided'}
                  </span>
                </div>

                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <Briefcase size={12} /> Experience
                  </span>
                  <span className="lr-cred-value">{expDisplay}</span>
                </div>

                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <Phone size={12} /> Contact Number
                  </span>
                  <span className="lr-cred-value">{lawyer.phone || 'Not provided'}</span>
                </div>

                <div className="lr-cred-tile">
                  <span className="lr-cred-label">
                    <Mail size={12} /> Email Address
                  </span>
                  <span className="lr-cred-value">{lawyer.email}</span>
                </div>
              </div>
            </section>

            {lawyer.officeAddress && (
              <section className="lr-info-card" aria-labelledby="office-heading">
                <h2 id="office-heading" className="lr-card-heading">
                  <Building2 size={19} color="#166534" /> Chambers / Office Address
                </h2>
                <p className="lr-bio-copy">{lawyer.officeAddress}</p>
              </section>
            )}

            <div className="lr-privacy-strip">
              <span className="lr-privacy-item">
                <ShieldCheck size={16} /> Bar Council ID Verified
              </span>
              <span className="lr-privacy-item">
                <Lock size={16} /> End-to-End Encrypted Chat
              </span>
              <span className="lr-privacy-item">
                <Video size={16} /> Direct WebRTC Video
              </span>
            </div>
          </div>

          <aside className="lr-booking-card" aria-label="Book consultation appointment">
            <div>
              <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>
                Book an Appointment
              </h3>
              <p className="lr-booking-sub">
                Schedule a 1-on-1 encrypted consultation session with {lawyer.name}.
              </p>
            </div>

            <form onSubmit={handleBooking} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="lr-booking-field">
                <label htmlFor="lr-booking-date">
                  <Calendar size={14} /> Select Date
                </label>
                <CalendarPicker
                  id="lr-booking-date"
                  value={date}
                  minDate={todayIso}
                  onChange={setDate}
                />
              </div>

              <div className="lr-booking-field">
                <label>
                  <Clock size={14} /> Select Time Slot
                </label>
                <div className="lr-slot-pills" role="radiogroup" aria-label="Consultation time slots">
                  {TIME_SLOTS.map((slot) => {
                    const selected = time === slot.value;
                    return (
                      <button
                        key={slot.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`lr-slot-pill ${selected ? 'is-selected' : ''}`}
                        onClick={() => setTime(slot.value)}
                      >
                        <span>{slot.label}</span>
                        {selected && <CheckCircle2 size={15} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="lr-confirm-booking-btn"
                disabled={booking || isSelfProfile}
              >
                <Calendar size={16} />
                {isSelfProfile
                  ? 'Your Own Profile'
                  : booking
                    ? 'Booking Slot...'
                    : 'Confirm Booking'}
              </button>

              <p className="lr-booking-footnote">
                Appointments sync immediately to your dashboard and notify the advocate.
              </p>
            </form>
          </aside>
        </div>
      </div>
    </main>
  );
};

export default LawyerDetails;
