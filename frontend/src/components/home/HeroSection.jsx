import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, ArrowRight } from 'lucide-react';

const QUICK_SPECIALTIES = ['Criminal Defense', 'Family Law', 'Corporate Law', 'Property Law'];

const MARQUEE_ITEMS = [
  'Family Law',
  'Criminal Defense',
  'Corporate Law',
  'Property Law',
  'Civil Litigation',
  'Labor & Employment',
  'Cyber Disputes',
  'Consumer Protection'
];

const HeroSection = ({ user }) => {
  const [query, setQuery] = useState('');
  const [city, setCity] = useState('');
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    navigate('/find-lawyers', {
      state: { query: query.trim(), searchName: query.trim(), searchCity: city.trim() }
    });
  };

  const dashboardRoute =
    user?.role === 'lawyer'
      ? '/lawyer-dashboard'
      : user?.role === 'admin'
        ? '/admin-panel'
        : '/user-dashboard';

  return (
    <section className="lr-hero" data-hero aria-label="Introduction">
      <div className="lr-container lr-hero-grid">
        <div className="lr-hero-copy">
          <p className="lr-hero-eyebrow" data-hero-fade>
            Bar-verified advocates &middot; End-to-end encrypted consultations
          </p>

          <h1 className="lr-hero-title">
            <span className="lr-line-mask">
              <span className="lr-line" data-hero-line>
                Counsel you can
              </span>
            </span>
            <span className="lr-line-mask">
              <span className="lr-line is-italic" data-hero-line>
                trust in private.
              </span>
            </span>
          </h1>

          <p className="lr-hero-sub" data-hero-fade>
            Search verified lawyers by practice and city, book a consultation, then speak
            directly over encrypted chat or peer-to-peer video.
          </p>

          <form className="lr-search" onSubmit={handleSearch} role="search" data-hero-fade>
            <label className="lr-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="text"
                placeholder="Practice area or lawyer name"
                aria-label="Search by practice area or lawyer name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="lr-search-field is-city">
              <MapPin size={16} aria-hidden="true" />
              <input
                type="text"
                placeholder="City"
                aria-label="Filter by city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            <button type="submit" className="lr-btn is-solid">
              Find lawyers
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="lr-hero-tags" data-hero-fade>
            <span>Popular</span>
            {QUICK_SPECIALTIES.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => navigate('/find-lawyers', { state: { filterSpecialization: spec } })}
              >
                {spec}
              </button>
            ))}
          </div>
        </div>

        <aside className="lr-hero-panel" data-hero-panel aria-label="Consultation preview">
          <div className="lr-hero-panel-inner" data-hero-panel-inner>
            <div className="lr-panel-head">
              <span className="lr-panel-label">Private case room</span>
              <span className="lr-panel-status">Encrypted</span>
            </div>
            <blockquote className="lr-panel-quote">
              &ldquo;Documents uploaded and reviewed. Ready for our consultation whenever you
              are.&rdquo;
            </blockquote>
            <dl className="lr-panel-facts">
              <div>
                <dt>Channel</dt>
                <dd>AES-256 end-to-end</dd>
              </div>
              <div>
                <dt>Consultation</dt>
                <dd>HD peer-to-peer video</dd>
              </div>
              <div>
                <dt>Verification</dt>
                <dd>Bar Council checked</dd>
              </div>
              <div>
                <dt>Case vault</dt>
                <dd>PDF, image &amp; voice</dd>
              </div>
            </dl>
            <div className="lr-panel-actions">
              {user ? (
                <>
                  <Link to="/chat" className="lr-btn is-solid">
                    Open messages
                  </Link>
                  <Link to={dashboardRoute} className="lr-btn is-outline">
                    Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/signup" className="lr-btn is-solid">
                    Get started
                  </Link>
                  <Link to="/lawyer-register" className="lr-btn is-outline">
                    Join as advocate
                  </Link>
                </>
              )}
            </div>
          </div>
        </aside>
      </div>

      <div className="lr-marquee" aria-hidden="true">
        <div className="lr-marquee-track" data-marquee>
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span key={`${item}-${i}`} className="lr-marquee-item">
              {item}
              <span className="lr-marquee-dot" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
