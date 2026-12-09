import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Moon, Sun } from 'lucide-react';

const PLATFORM_LINKS = [
  { label: 'How it works', to: '#how-it-works', isHash: true },
  { label: 'Features', to: '#features', isHash: true },
  { label: 'For lawyers', to: '#for-lawyers', isHash: true },
  { label: 'Practice areas', to: '#practice-areas', isHash: true },
  { label: 'Find a lawyer', to: '/find-lawyers' },
  { label: 'Join as a lawyer', to: '/lawyer-register' },
  { label: 'About us', to: '/about' }
];

const LEGAL_LINKS = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'FAQ', to: '#faq', isHash: true },
  { label: 'Contact', to: '/contact' }
];

const Footer = ({ theme, onToggleTheme }) => {
  return (
    <footer className="lp-footer">
      <div className="lp-container">
        <div className="lp-footer-grid">
          <div className="lp-footer-brand-col">
            <Link to="/" className="lp-footer-brand" aria-label="LegalReach home">
              <span className="lp-footer-mark" aria-hidden="true">
                LR
              </span>
            </Link>

            <div>
              <p className="lp-footer-tagline">
                Find a Bar-verified lawyer, and consult online.
              </p>
              <p className="lp-footer-disclaimer">
                LegalReach connects you with lawyers; it does not provide legal advice itself.
              </p>
            </div>
          </div>

          <nav aria-label="Platform navigation">
            <h2 className="lp-footer-heading">Platform</h2>
            <ul className="lp-footer-links">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.label}>
                  {item.isHash ? <a href={item.to}>{item.label}</a> : <Link to={item.to}>{item.label}</Link>}
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal navigation">
            <h2 className="lp-footer-heading">Legal</h2>
            <ul className="lp-footer-links">
              {LEGAL_LINKS.map((item) => (
                <li key={item.label}>
                  {item.isHash ? <a href={item.to}>{item.label}</a> : <Link to={item.to}>{item.label}</Link>}
                </li>
              ))}
              <li>
                <a
                  href="https://github.com/Adityaaknkar16/Legal-Reach"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>GitHub</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="lp-footer-heading">Contact</h2>
            <ul className="lp-footer-links">
              <li>
                <a href="mailto:support@legalreach.in">support@legalreach.in</a>
              </li>
              <li>
                <button
                  type="button"
                  className="lp-footer-theme-btn"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  {theme === 'dark' ? (
                    <Sun size={14} aria-hidden="true" />
                  ) : (
                    <Moon size={14} aria-hidden="true" />
                  )}
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="lp-footer-crowd-wrap" aria-hidden="true">
        <img
          src="/footer-crowd.svg"
          alt=""
          width="1440"
          height="240"
          loading="lazy"
          className="lp-footer-crowd-img"
        />
      </div>
    </footer>
  );
};

export default Footer;
