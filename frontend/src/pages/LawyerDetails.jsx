import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useParams, useNavigate } from 'react-router-dom';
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
import { LawyerDetailsSkeleton, SkeletonBox, StairsLoader } from '../components/Skeleton';
import CalendarPicker from '../components/common/CalendarPicker';
import { API_URL } from '../config/env';
import { useCall } from '../context/useCall';
import { downloadConsultationIcs } from '../utils/icsExport';
import './LawyerDetails.css';

const LAST_MODE_KEY = 'lr_last_consultation_mode';
const CONSULTATION_MODES = [
  { value: 'video', label: 'Video Call' },
  { value: 'audio', label: 'Voice Call' },
  { value: 'in-person', label: 'In-Person' }
];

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
  const location = useLocation();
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
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState(() => {
    try {
      const saved = localStorage.getItem(LAST_MODE_KEY);
      return ['video', 'audio', 'in-person'].includes(saved) ? saved : 'video';
    } catch {
      return 'video';
    }
  });
  const [bookedSlots, setBookedSlots] = useState([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({ date: '', time: '' });
  const [bookingReceipt, setBookingReceipt] = useState(null);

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

  useEffect(() => {
    if (!loading && lawyer && location.hash === '#request-consultation') {
      const target = document.getElementById('request-consultation');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, lawyer, location.hash]);

  useEffect(() => {
    if (!lawyer?._id || !date) {
      setBookedSlots([]);
      setLoadingAvailability(false);
      return undefined;
    }

    let cancelled = false;
    setLoadingAvailability(true);
    axios
      .get(`${API_URL}/api/appointments/availability/${lawyer._id}?date=${encodeURIComponent(date)}`)
      .then((res) => {
        if (cancelled) return;
        const slots = Array.isArray(res.data?.bookedSlots) ? res.data.bookedSlots : [];
        setBookedSlots(slots);
        setTime((prevTime) => (slots.includes(prevTime) ? '' : prevTime));
      })
      .catch(() => {
        if (!cancelled) setBookedSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingAvailability(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lawyer?._id, date]);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    try {
      localStorage.setItem(LAST_MODE_KEY, nextMode);
    } catch {
      // ignore storage errors
    }
  };

  const validateFieldOnBlur = (fieldName) => {
    if (fieldName === 'date' && !date) {
      setFieldErrors((prev) => ({
        ...prev,
        date: 'Choose a consultation date from the calendar before picking a time.'
      }));
    } else if (fieldName === 'time' && !time) {
      setFieldErrors((prev) => ({
        ...prev,
        time: 'Select an available time slot (e.g., 10:00 AM – 11:00 AM).'
      }));
    }
  };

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
      setFieldErrors({
        date: !date ? 'Select a consultation date from the calendar.' : '',
        time: !time ? 'Pick an available time slot to continue.' : ''
      });
      setStatusMessage({
        type: 'error',
        text: 'Please choose both a consultation date and an available time slot.'
      });
      return;
    }

    try {
      setBooking(true);
      setStatusMessage({ type: '', text: '' });
      setFieldErrors({ date: '', time: '' });
      await axios.post(
        `${API_URL}/api/appointments/book`,
        { lawyerId: lawyer._id, date, time, mode, notes: notes.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNotes('');

      setBookingReceipt({
        lawyerName: lawyer.name,
        date,
        time,
        mode,
        officeAddress: lawyer.officeAddress || ''
      });
      setStatusMessage({
        type: 'success',
        text: 'Consultation booked! Download a calendar invite or open your dashboard.'
      });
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
                    className="btn fx-97 is-light"
                  >
                    <span className="btn-label">
                      <MessageSquare size={16} /> Message Advocate
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="btn fx-97 is-light"
                    onClick={() =>
                      startCall({
                        to: lawyer._id,
                        peerName: lawyer.name,
                        callType: 'video'
                      })
                    }
                  >
                    <span className="btn-label">
                      <Video size={16} /> Video Call
                    </span>
                  </button>
                </>
              ) : connectionStatus === 'pending' ? (
                <span className="lr-hero-pending-pill">
                  <Clock size={15} /> Connection Request Pending
                </span>
              ) : (
                <button
                  type="button"
                  className="btn fx-97 is-light"
                  onClick={handleConnect}
                  disabled={connecting}
                >
                  <span className="btn-label">
                    <Send size={15} />
                    <span>{connecting ? 'Sending Request...' : 'Send Connection Request'}</span>
                  </span>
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
                <Scale size={19} color="#8c1d1e" /> About &amp; Practice Focus
              </h2>
              <p className="lr-bio-copy">
                {lawyer.bio ||
                  'Verified Legal-Reach advocate available for legal consultation, document review, and case guidance.'}
              </p>
            </section>

            <section className="lr-info-card" aria-labelledby="specialties-heading">
              <h2 id="specialties-heading" className="lr-card-heading">
                <Briefcase size={19} color="#8c1d1e" /> Practice Areas &amp; Specialties
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <span className="lr-cred-badge-pill">
                  {lawyer.specialization || 'General Practice'}
                </span>
                <span className="lr-cred-badge-pill is-steel">Legal Consultation</span>
                <span className="lr-cred-badge-pill is-steel">Document Review</span>
                <span className="lr-cred-badge-pill is-steel">Dispute Guidance</span>
              </div>
            </section>

            <section className="lr-info-card" aria-labelledby="credentials-heading">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <h2 id="credentials-heading" className="lr-card-heading" style={{ margin: 0 }}>
                  <Award size={19} color="#8c1d1e" /> Credentials &amp; Verification Status
                </h2>
                <span className="lr-admin-reviewed-note">Reviewed by Legal-Reach Admin Team</span>
              </div>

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
                <Lock size={16} /> Client-Side Encrypted Chat
              </span>
              <span className="lr-privacy-item">
                <Video size={16} /> Direct Browser Voice &amp; Video
              </span>
            </div>
          </div>

          <aside
            id="request-consultation"
            className="lr-booking-card"
            aria-label="Request a consultation"
          >
            <div>
              <span className="lr-availability-label">Consultation Availability</span>
              <h3 style={{ margin: '4px 0 0', fontSize: '20px', fontWeight: 700 }}>
                Request a Consultation
              </h3>
              <p className="lr-booking-sub">
                Briefly describe your legal matter so the lawyer can review context before
                confirming.
              </p>
            </div>

            {bookingReceipt ? (
              <div className="lr-booking-success-card" role="status">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontWeight: 700, fontSize: '15px' }}>
                  <CheckCircle2 size={18} /> Slot Reserved
                </div>
                <p style={{ margin: '6px 0 12px', fontSize: '13.5px', color: '#3f4a44', lineHeight: 1.5 }}>
                  Requested a <strong>{bookingReceipt.mode === 'audio' ? 'Voice Call' : bookingReceipt.mode === 'in-person' ? 'In-Person' : 'Video Call'}</strong> with{' '}
                  <strong>{bookingReceipt.lawyerName}</strong> on <strong>{bookingReceipt.date}</strong> at{' '}
                  <strong>{bookingReceipt.time}</strong>.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn fx-97 is-solid is-block"
                    onClick={() =>
                      downloadConsultationIcs({
                        lawyerName: bookingReceipt.lawyerName,
                        dateIso: bookingReceipt.date,
                        slotValue: bookingReceipt.time,
                        mode: bookingReceipt.mode,
                        officeAddress: bookingReceipt.officeAddress
                      })
                    }
                  >
                    <span className="btn-label">
                      <Calendar size={15} /> Add to calendar (.ics)
                    </span>
                  </button>
                  <button
                    type="button"
                    className="lr-slot-pill lr-tap-target"
                    style={{ justifyContent: 'center', fontWeight: 600 }}
                    onClick={() => navigate('/user-dashboard')}
                  >
                    Go to my consultations
                  </button>
                  <button
                    type="button"
                    className="lr-slot-pill lr-tap-target"
                    style={{ justifyContent: 'center' }}
                    onClick={() => setBookingReceipt(null)}
                  >
                    Book another slot
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBooking} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="lr-booking-field">
                  <label>Consultation Mode</label>
                  <div className="lr-mode-pills" role="radiogroup" aria-label="Consultation mode">
                    {CONSULTATION_MODES.map((m) => {
                      const active = mode === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`lr-mode-pill lr-tap-target ${active ? 'is-selected' : ''}`}
                          onClick={() => handleModeChange(m.value)}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className="lr-booking-field"
                  onBlur={() => validateFieldOnBlur('date')}
                >
                  <label htmlFor="lr-booking-date">
                    <Calendar size={14} /> Select Date
                  </label>
                  <CalendarPicker
                    id="lr-booking-date"
                    value={date}
                    minDate={todayIso}
                    onChange={(nextIso) => {
                      setDate(nextIso);
                      setFieldErrors((prev) => ({ ...prev, date: '' }));
                    }}
                  />
                  {fieldErrors.date && (
                    <div className="lr-inline-field-error" role="alert">
                      {fieldErrors.date}
                    </div>
                  )}
                </div>

                <div
                  className="lr-booking-field"
                  onBlur={() => validateFieldOnBlur('time')}
                >
                  <label>
                    <Clock size={14} /> Select Time Slot
                  </label>
                  {loadingAvailability ? (
                    <div aria-busy="true" aria-label="Checking slot availability">
                      <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 10px' }}>
                        <StairsLoader size="sm" color="#8c1d1e" label="Checking slot availability..." />
                      </div>
                      <div className="lr-slot-pills">
                        <SkeletonBox width="100%" height="44px" />
                        <SkeletonBox width="100%" height="44px" />
                        <SkeletonBox width="100%" height="44px" />
                      </div>
                    </div>
                  ) : (
                    <div className="lr-slot-pills" role="radiogroup" aria-label="Consultation time slots">
                      {TIME_SLOTS.map((slot) => {
                        const isBooked = bookedSlots.includes(slot.value);
                        const selected = time === slot.value && !isBooked;
                        return (
                          <button
                            key={slot.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={isBooked}
                            className={`lr-slot-pill lr-tap-target ${selected ? 'is-selected' : ''}`}
                            onClick={() => {
                              setTime(slot.value);
                              setFieldErrors((prev) => ({ ...prev, time: '' }));
                            }}
                          >
                            <span>{slot.label}</span>
                            {isBooked ? (
                              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#991b1b' }}>
                                Booked
                              </span>
                            ) : selected ? (
                              <CheckCircle2 size={15} />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {fieldErrors.time && (
                    <div className="lr-inline-field-error" role="alert">
                      {fieldErrors.time}
                    </div>
                  )}
                </div>

                <div className="lr-booking-field">
                  <label htmlFor="lr-booking-notes">Case Summary (Optional)</label>
                  <textarea
                    id="lr-booking-notes"
                    rows={3}
                    maxLength={1000}
                    placeholder="Briefly describe your legal matter so the lawyer can review context before confirming."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="lr-booking-notes-input"
                  />
                </div>

                <button
                  type="submit"
                  className="btn fx-97 is-solid is-block"
                  disabled={booking || isSelfProfile}
                >
                  <span className="btn-label">
                    {booking ? <StairsLoader size="xs" decorative /> : <Calendar size={16} />}
                    <span>
                      {isSelfProfile
                        ? 'Your Own Profile'
                        : booking
                          ? 'Sending Request...'
                          : 'Send Consultation Request'}
                    </span>
                  </span>
                </button>

                <p className="lr-booking-footnote">
                  Confirmed appointments can be exported directly to Google Calendar, Outlook, or
                  Apple Calendar.
                </p>
              </form>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};

export default LawyerDetails;
