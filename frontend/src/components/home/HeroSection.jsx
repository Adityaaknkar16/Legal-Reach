import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Video,
  Lock,
  CalendarCheck,
  MessageSquare
} from 'lucide-react';

const QUICK_SPECIALTIES = [
  'Criminal Defense',
  'Family Law',
  'Corporate Law',
  'Property Law',
  'Labor & Employment Law'
];

/**
 * Asymmetric editorial hero with unified lawyer/location search and live capability showcase.
 */
const HeroSection = ({ user, token }) => {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    navigate('/find-lawyers', {
      state: {
        query: query.trim(),
        searchName: query.trim(),
        searchCity: city.trim()
      }
    });
  };

  const handleSpecialtyClick = (specialization) => {
    navigate('/find-lawyers', {
      state: { filterSpecialization: specialization }
    });
  };

  const dashboardRoute =
    user?.role === 'lawyer'
      ? '/lawyer-dashboard'
      : user?.role === 'admin'
        ? '/admin-panel'
        : '/user-dashboard';

  return (
    <section className="lr-hero" aria-label="Introduction">
      <div className="lr-home-container">
        <div className="lr-hero-grid">
          <div>
            <div className="lr-hero-eyebrow">
              <span className="lr-hero-eyebrow-dot" aria-hidden="true" />
              <span>Bar-Verified Advocates · End-to-End Encrypted Consultations</span>
            </div>

            <h1 className="lr-hero-title">
              Trusted Legal Counsel,{' '}
              <span className="lr-hero-highlight">Direct & Private.</span>
            </h1>

            <p className="lr-hero-subtitle">
              Find verified lawyers by practice area and city, book scheduled consultations,
              and speak privately over encrypted chat and peer-to-peer HD WebRTC video.
            </p>

            <form className="lr-hero-search-form" onSubmit={handleSearch} role="search">
              <div className="lr-search-field">
                <Search size={17} color="#6b7280" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Practice area or lawyer name..."
                  aria-label="Search by practice area or lawyer name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="lr-search-field is-city">
                <MapPin size={17} color="#6b7280" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="City (e.g. Pune)"
                  aria-label="Filter by city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <button type="submit" className="lr-hero-search-btn">
                <span>Find Lawyers</span>
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="lr-hero-tags">
              <span className="lr-hero-tag-label">Popular:</span>
              {QUICK_SPECIALTIES.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  className="lr-hero-tag-btn"
                  onClick={() => handleSpecialtyClick(spec)}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>

          <aside className="lr-hero-showcase" aria-label="Consultation workspace preview">
            <div className="lr-showcase-top">
              <div className="lr-showcase-peer">
                <div className="lr-showcase-avatar">LR</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '15px' }}>Private Case Room</div>
                  <div style={{ fontSize: '12.5px', color: '#a3afa8' }}>
                    Direct Client–Advocate Channel
                  </div>
                </div>
              </div>
              <span className="lr-showcase-badge">
                <Lock size={12} /> AES-256 E2EE
              </span>
            </div>

            <div className="lr-showcase-bubble">
              “Documents uploaded and reviewed. Ready for our encrypted WebRTC video
              consultation whenever you are.”
            </div>

            <div className="lr-showcase-tiles">
              <div className="lr-showcase-tile">
                <span className="lr-showcase-tile-label">
                  <Video size={13} color="#cff83e" /> WebRTC Calling
                </span>
                <span className="lr-showcase-tile-value">HD Peer-to-Peer</span>
              </div>
              <div className="lr-showcase-tile">
                <span className="lr-showcase-tile-label">
                  <ShieldCheck size={13} color="#3fbf6a" /> Verification
                </span>
                <span className="lr-showcase-tile-value">Bar ID Checked</span>
              </div>
              <div className="lr-showcase-tile">
                <span className="lr-showcase-tile-label">
                  <MessageSquare size={13} color="#cff83e" /> Case Vault
                </span>
                <span className="lr-showcase-tile-value">PDF, Image & Voice</span>
              </div>
              <div className="lr-showcase-tile">
                <span className="lr-showcase-tile-label">
                  <CalendarCheck size={13} color="#3fbf6a" /> Appointments
                </span>
                <span className="lr-showcase-tile-value">Instant Booking</span>
              </div>
            </div>

            <div className="lr-showcase-actions">
              {token && user ? (
                <>
                  <Link to="/chat" className="lr-btn-lime">
                    Open Messages <ArrowRight size={15} />
                  </Link>
                  <Link to={dashboardRoute} className="lr-btn-dark-ghost">
                    Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/signup" className="lr-btn-lime">
                    Get Started Free <ArrowRight size={15} />
                  </Link>
                  <Link to="/lawyer-register" className="lr-btn-dark-ghost">
                    Join as Advocate
                  </Link>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
