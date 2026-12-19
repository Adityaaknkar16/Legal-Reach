import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import BrandCrest from '../common/BrandCrest';

const PLATFORM_LINKS = [
  { label: 'Find Lawyers', to: '/find-lawyers' },
  { label: 'AI Assistant', to: '/assistant' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Practice Areas', to: '/practice-areas' }
];

const PROFESSIONAL_LINKS = [
  { label: 'For Lawyers', to: '/for-lawyers' },
  { label: 'Lawyer Registration', to: '/lawyer-register' },
  { label: 'Trust & Security', to: '/trust' }
];

const RESOURCE_LINKS = [
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact Support', to: '/contact' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms of Service', to: '/terms' }
];

const Footer = () => {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-top">
        <div className="lp-container-narrow lp-footer-top-grid">
          <div className="lp-footer-brand-block">
            <BrandCrest size={46} className="lp-footer-crest" />
            <div className="lp-footer-brand-text">
              <span className="lp-footer-brand-serif">Legal-Reach</span>
              <span className="lp-footer-brand-sub">Bar-Verified Counsel</span>
            </div>
          </div>

          <div className="lp-footer-info-col">
            <div className="lp-footer-info-title">Platform Mission</div>
            <div>
              Direct access to verified legal counsel, encrypted consultations, and constitutional
              context.
            </div>
          </div>

          <div className="lp-footer-info-col">
            <div className="lp-footer-info-row">
              <span>Phone:</span> +91 20 4850 9200
            </div>
            <div className="lp-footer-info-row">
              <span>Support:</span>{' '}
              <a href="mailto:support@legalreach.in">support@legalreach.in</a>
            </div>
            <div className="lp-footer-info-row">
              <span>Platform:</span>{' '}
              <Link to="/about">About Legal-Reach</Link>
            </div>
          </div>

          <div className="lp-footer-info-col">
            <div className="lp-footer-info-title">Support Hours</div>
            <div>Mon - Thu: 09:00 - 19:00 IST</div>
            <div>Fri - Sat: 09:00 - 17:00 IST</div>
          </div>
        </div>
      </div>

      <div className="lp-footer-bottom">
        <div className="lp-container-narrow">
          <h2 className="lp-footer-overview-title">Site Overview</h2>

          <div className="lp-footer-overview-grid is-3col-nav">
            <div className="lp-footer-overview-col">
              <h3>Platform</h3>
              <ul className="lp-footer-overview-list">
                {PLATFORM_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>&rsaquo; {item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lp-footer-overview-col">
              <h3>For Professionals</h3>
              <ul className="lp-footer-overview-list">
                {PROFESSIONAL_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>&rsaquo; {item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lp-footer-overview-col">
              <h3>Resources</h3>
              <ul className="lp-footer-overview-list">
                {RESOURCE_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>&rsaquo; {item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <nav className="lp-footer-bottom-nav" aria-label="Footer navigation">
            <Link to="/app">App Home</Link>
            <Link to="/find-lawyers">Find Lawyers</Link>
            <Link to="/assistant">AI Assistant</Link>
            <Link to="/for-lawyers">For Lawyers</Link>
            <Link to="/trust">Trust &amp; Security</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
            <a
              href="https://github.com/Adityaaknkar16/Legal-Reach"
              target="_blank"
              rel="noopener noreferrer"
              className="lp-footer-ext"
            >
              GitHub <ArrowUpRight size={11} aria-hidden="true" />
            </a>
          </nav>

          <p className="lp-footer-legal-note">
            &copy; Legal-Reach. Legal-Reach is a technology platform connecting clients with
            independent lawyers and is not a law firm.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
