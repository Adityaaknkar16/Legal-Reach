import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Menu, Phone, X } from 'lucide-react';
import BrandCrest from '../common/BrandCrest';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Practice Areas', to: '/practice-areas' },
  { label: 'For Lawyers', to: '/for-lawyers' },
  { label: 'Trust', to: '/trust' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' }
];

const getDashboardDestination = () => {
  try {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!token || !user) return null;
    if (user.role === 'admin') return { label: 'Admin Console', to: '/admin-panel' };
    if (user.role === 'lawyer') return { label: 'Dashboard', to: '/lawyer-dashboard' };
    return { label: 'Dashboard', to: '/user-dashboard' };
  } catch {
    return null;
  }
};

const Header = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const dashboardLink = getDashboardDestination();

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <a href="#main-content" className="lp-skip-link">
        Skip to content
      </a>

      <header className="lp-header">
        <div className="lp-header-inner">
          <Link to="/" className="lp-brand" aria-label="LegalReach home">
            <BrandCrest size={42} className="lp-brand-crest" />
            <span className="lp-brand-text">
              <span className="lp-brand-serif">LegalReach</span>
              <span className="lp-brand-sub">Bar-Verified Counsel</span>
            </span>
          </Link>

          <div className="lp-header-right">
            <div className="lp-header-hours">
              <span>Monday - Saturday 09:00 - 20:00 IST</span>
              <span className="lp-hours-sep">|</span>
              {dashboardLink ? (
                <Link to={dashboardLink.to} className="lp-header-signin">
                  {dashboardLink.label}
                </Link>
              ) : (
                <Link to="/login" className="lp-header-signin">
                  Sign in
                </Link>
              )}
              <Link to="/find-lawyers" className="lp-header-signin">
                Directory
              </Link>
              <Link to="/assistant" className="lp-header-signin">
                Assistant
              </Link>
            </div>

            <nav className="lp-nav-desktop" aria-label="Primary sections">
              {NAV_LINKS.map((item) => {
                const isActive = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`lp-nav-link ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <aside className="lp-ribbon-tab" aria-label="Direct support contact">
            <span className="lp-ribbon-title">We are here for you!</span>
            <a href="tel:+912048509200" className="lp-ribbon-row">
              <Phone size={11} aria-hidden="true" />
              <span>+91 20 4850 9200</span>
            </a>
            <a href="mailto:support@legalreach.in" className="lp-ribbon-row">
              <Mail size={11} aria-hidden="true" />
              <span>support@legalreach.in</span>
            </a>
          </aside>

          <button
            type="button"
            className="lp-icon-btn lp-mobile-trigger"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="lp-mobile-drawer"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menuOpen && (
          <nav id="lp-mobile-drawer" className="lp-mobile-menu" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="lp-mobile-link"
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/assistant"
              className="lp-mobile-link"
              onClick={() => setMenuOpen(false)}
            >
              Legal Assistant
            </Link>
            <div className="lp-mobile-ctas">
              <Link
                to={dashboardLink ? dashboardLink.to : '/login'}
                className="lp-btn-secondary"
                onClick={() => setMenuOpen(false)}
              >
                {dashboardLink ? dashboardLink.label : 'Sign in'}
              </Link>
              <Link to="/find-lawyers" className="lp-btn-burgundy" onClick={() => setMenuOpen(false)}>
                Find a lawyer
              </Link>
            </div>
          </nav>
        )}
      </header>
    </>
  );
};

export default Header;
