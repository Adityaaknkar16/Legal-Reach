import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Mail,
  Phone,
  MapPin,
  ArrowUpRight,
  ShieldCheck,
  Lock,
  Scale,
  MessageSquare,
  ArrowUp
} from 'lucide-react';
import './FooterSection.css';

const PRACTICE_LINKS = [
  'Family Law',
  'Criminal Defense',
  'Corporate Law',
  'Property Law',
  'Civil Litigation',
  'Labor & Employment Law'
];

/**
 * Rounded obsidian-to-mint-glow LegalReach footer with interactive consultation intake and marquee.
 */
const FooterSection = () => {
  const navigate = useNavigate();
  const [practiceArea, setPracticeArea] = useState('');
  const [mode, setMode] = useState('');
  const [notes, setNotes] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [formError, setFormError] = useState('');

  const handleInquirySubmit = (e) => {
    e.preventDefault();
    if (!practiceArea) {
      setFormError('Please select a legal practice area.');
      return;
    }
    if (!agreed) {
      setFormError('Please accept the privacy terms to continue.');
      return;
    }
    setFormError('');
    navigate('/find-lawyers', {
      state: {
        filterSpecialization: practiceArea,
        query: practiceArea,
        preferredMode: mode || 'WebRTC Video Call',
        inquiryNote: notes.trim()
      }
    });
  };

  const handleFilterNavigate = (specialization) => {
    navigate('/find-lawyers', { state: { filterSpecialization: specialization } });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderMarqueeTrack = () => (
    <div className="lr-footer-marquee-group">
      {Array.from({ length: 4 }).map((_, idx) => (
        <span key={idx} className="lr-footer-marquee-text">
          Book a consultation <span className="lr-footer-marquee-arrow">↗</span>
        </span>
      ))}
    </div>
  );

  return (
    <footer className="lr-footer-shell" aria-label="Consultation inquiry and site footer">
      <div style={{ padding: '0 14px' }}>
        <div className="lr-footer-dark-block">
          <div className="lr-footer-top-grid">
            <div className="lr-footer-copy">
              <h2>Got a legal matter to discuss?</h2>
              <p>
                Connect privately with Bar-verified advocates over encrypted chat and live
                peer-to-peer WebRTC video. Let&apos;s resolve your case with clarity.
              </p>

              <div className="lr-footer-cta-row">
                <Link to="/find-lawyers" className="lr-footer-btn-green">
                  Book a consultation
                </Link>
                <Link to="/chat" className="lr-footer-btn-outline">
                  Open Encrypted Chat
                </Link>
              </div>

              <div className="lr-footer-contact-list">
                <div className="lr-footer-contact-item">
                  <Mail size={16} color="#a3afa8" aria-hidden="true" />
                  <a href="mailto:support@legalreach.in">support@legalreach.in</a>
                </div>
                <div className="lr-footer-contact-item">
                  <Phone size={16} color="#a3afa8" aria-hidden="true" />
                  <a href="tel:+912048509200">+91 20 4850 9200</a>
                </div>
                <div className="lr-footer-contact-item">
                  <MapPin size={16} color="#a3afa8" aria-hidden="true" />
                  <span>Pune · Mumbai · Delhi · Bangalore, India</span>
                </div>
              </div>
            </div>

            <form className="lr-footer-form-card" onSubmit={handleInquirySubmit}>
              <div className="lr-footer-form-row">
                <div className="lr-footer-field">
                  <label htmlFor="lr-footer-area">What legal help do you need?*</label>
                  <select
                    id="lr-footer-area"
                    className="lr-footer-select"
                    value={practiceArea}
                    onChange={(e) => setPracticeArea(e.target.value)}
                  >
                    <option value="">Select Practice Area</option>
                    {PRACTICE_LINKS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lr-footer-field">
                  <label htmlFor="lr-footer-mode">Consultation Mode*</label>
                  <select
                    id="lr-footer-mode"
                    className="lr-footer-select"
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                  >
                    <option value="">Select Mode</option>
                    <option value="WebRTC Video Call">WebRTC Video Call</option>
                    <option value="Encrypted Chat">Encrypted Chat</option>
                    <option value="Voice Consultation">Voice Consultation</option>
                    <option value="Scheduled Appointment">Scheduled Appointment</option>
                  </select>
                </div>
              </div>

              <div className="lr-footer-field">
                <label htmlFor="lr-footer-notes">Brief Case Summary</label>
                <textarea
                  id="lr-footer-notes"
                  className="lr-footer-textarea"
                  placeholder="Briefly describe your legal need..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {formError && (
                <p className="lr-footer-form-error" role="alert">
                  {formError}
                </p>
              )}

              <label className="lr-footer-consent">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  You agree to our <Link to="/about">privacy policy</Link>.
                </span>
              </label>

              <button type="submit" className="lr-footer-submit-btn">
                Find Matching Advocate
              </button>
            </form>
          </div>

          <div className="lr-footer-marquee-wrap">
            <Link to="/find-lawyers" className="lr-footer-marquee-link" aria-label="Book a consultation">
              {renderMarqueeTrack()}
              <div aria-hidden="true">{renderMarqueeTrack()}</div>
            </Link>
          </div>
        </div>
      </div>

      <div className="lr-footer-lower">
        <div className="lr-footer-cols">
          <div className="lr-footer-col">
            <h3>Practice Areas</h3>
            <ul>
              {PRACTICE_LINKS.map((area) => (
                <li key={area}>
                  <button type="button" onClick={() => handleFilterNavigate(area)}>
                    {area}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lr-footer-col">
            <h3>Solutions</h3>
            <ul>
              <li>
                <Link to="/find-lawyers">
                  WebRTC Video Consult <ArrowUpRight size={13} />
                </Link>
              </li>
              <li>
                <Link to="/chat">E2EE Case Chat</Link>
              </li>
              <li>
                <Link to="/service">Case Document Vault</Link>
              </li>
              <li>
                <Link to="/find-lawyers">Appointment Booking</Link>
              </li>
              <li>
                <Link to="/find-lawyers">Verified Directory</Link>
              </li>
              <li>
                <Link to="/lawyer-register">Practice Onboarding</Link>
              </li>
            </ul>
          </div>

          <div className="lr-footer-col">
            <h3>Platform</h3>
            <ul>
              <li>
                <Link to="/about">About LegalReach</Link>
              </li>
              <li>
                <Link to="/find-lawyers">Find Lawyers</Link>
              </li>
              <li>
                <Link to="/user-dashboard">Client Dashboard</Link>
              </li>
              <li>
                <Link to="/lawyer-dashboard">Advocate Dashboard</Link>
              </li>
              <li>
                <Link to="/lawyer-register">Join as Advocate</Link>
              </li>
              <li>
                <Link to="/signup">Create Account</Link>
              </li>
            </ul>
          </div>

          <div className="lr-footer-col">
            <h3>Connect</h3>
            <ul>
              <li>
                <Link to="/chat">Messages</Link>
              </li>
              <li>
                <Link to="/service">Services</Link>
              </li>
              <li>
                <Link to="/login">Sign In</Link>
              </li>
              <li>
                <Link to="/forgot-password">Account Recovery</Link>
              </li>
              <li>
                <a href="mailto:support@legalreach.in">Email Support</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="lr-footer-bottom-bar">
          <span>© 2026 LegalReach</span>
          <span>End-to-End Encrypted · India</span>
          <div className="lr-footer-social-pills">
            <Link to="/about" className="lr-footer-icon-link" title="Security & Verification" aria-label="Security and Verification">
              <ShieldCheck size={15} />
            </Link>
            <Link to="/chat" className="lr-footer-icon-link" title="Encrypted Chat" aria-label="Encrypted Chat">
              <Lock size={15} />
            </Link>
            <Link to="/service" className="lr-footer-icon-link" title="Consultation Workspace" aria-label="Consultation Workspace">
              <MessageSquare size={15} />
            </Link>
            <Link to="/find-lawyers" className="lr-footer-icon-link" title="Legal Directory" aria-label="Legal Directory">
              <Scale size={15} />
            </Link>
            <button
              type="button"
              onClick={scrollToTop}
              className="lr-footer-icon-link"
              title="Back to top"
              aria-label="Scroll back to top"
            >
              <ArrowUp size={15} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default FooterSection;
