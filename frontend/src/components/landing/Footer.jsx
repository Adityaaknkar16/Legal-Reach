import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const AREAS_LINKS = [
  { label: 'Family Law', to: '/find-lawyers?specialization=Family%20Law' },
  { label: 'Labor & Employment', to: '/find-lawyers?specialization=Labor%20%26%20Employment%20Law' },
  { label: 'Criminal Defense', to: '/find-lawyers?specialization=Criminal%20Defense' },
  { label: 'Corporate Law', to: '/find-lawyers?specialization=Corporate%20Law' },
  { label: 'Property Law', to: '/find-lawyers?specialization=Property%20Law' },
  { label: 'Civil Litigation', to: '/find-lawyers?specialization=Civil%20Litigation' }
];

const GENERAL_LINKS = [
  { label: 'Find a Lawyer', to: '/find-lawyers' },
  { label: 'Legal Assistant', to: '/assistant' },
  { label: 'Client Dashboard', to: '/user-dashboard' },
  { label: 'Advocate Workspace', to: '/lawyer-dashboard' },
  { label: 'Encrypted Chat', to: '/chat' }
];

const Footer = () => {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-top">
        <div className="lp-container-narrow lp-footer-top-grid">
          <div className="lp-footer-brand-block">
            <span className="lp-footer-brand-serif">LegalReach</span>
            <span className="lp-footer-brand-sub">Bar-Verified Counsel</span>
          </div>

          <div className="lp-footer-info-col">
            <div className="lp-footer-info-title">LegalReach Platform</div>
            <div>Bar-Verified Indian Advocates</div>
            <div>Online Chat &amp; Video Chambers</div>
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
              <Link to="/about">About LegalReach</Link>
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

          <div className="lp-footer-overview-grid">
            <div className="lp-footer-overview-col">
              <h3>Practice Areas</h3>
              <ul className="lp-footer-overview-list is-3col">
                {AREAS_LINKS.map((item) => (
                  <li key={item.label}>
                    <Link to={item.to}>&rsaquo; {item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lp-footer-overview-col">
              <h3>Platform</h3>
              <ul className="lp-footer-overview-list is-2col">
                {GENERAL_LINKS.map((item) => (
                  <li key={item.label}>
                    <Link to={item.to}>&rsaquo; {item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <nav className="lp-footer-bottom-nav" aria-label="Footer navigation">
            <Link to="/">Home</Link>
            <Link to="/how-it-works">How It Works</Link>
            <Link to="/practice-areas">Practice Areas</Link>
            <Link to="/for-lawyers">For Lawyers</Link>
            <Link to="/trust">Trust</Link>
            <Link to="/about">About</Link>
            <Link to="/find-lawyers">Directory</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy Policy</Link>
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
            LegalReach connects you with Bar-verified advocates; it does not provide legal advice itself.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
