import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import './FooterSection.css';

const PLATFORM_LINKS = [
  { label: 'Find a lawyer', to: '/find-lawyers' },
  { label: 'Join as a lawyer', to: '/lawyer-register' },
  { label: 'Messages', to: '/chat' },
  { label: 'Case documents', to: '/service' },
  { label: 'Client dashboard', to: '/user-dashboard' },
  { label: 'Advocate dashboard', to: '/lawyer-dashboard' },
  { label: 'About us', to: '/about' }
];

const LEGAL_LINKS = [
  { label: 'Terms of Service', to: '/terms' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' }
];

const FooterSection = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="lr-footer" aria-label="Site footer">
      <div className="lr-footer-container">
        <div className="lr-footer-grid">
          <div className="lr-footer-brand-col">
            <Link to="/" className="lr-foot-brand" aria-label="LegalReach landing page">
              <span className="lr-foot-mark" aria-hidden="true">
                LR
              </span>
            </Link>

            <div>
              <p className="lr-footer-tagline">
                Find a Bar-verified lawyer, and consult online.
              </p>
              <p className="lr-footer-disclaimer">
                LegalReach connects you with lawyers; it does not provide legal advice itself.
              </p>
            </div>
          </div>

          <nav className="lr-footer-col" aria-label="Platform">
            <h2>Platform</h2>
            <ul>
              {PLATFORM_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="lr-footer-col" aria-label="Legal">
            <h2>Legal</h2>
            <ul>
              {LEGAL_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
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

          <div className="lr-footer-col">
            <h2>Contact</h2>
            <ul>
              <li>
                <a href="mailto:support@legalreach.in">support@legalreach.in</a>
              </li>
              <li>
                <a href="tel:+912048509200">+91 20 4850 9200</a>
              </li>
              <li>
                <button type="button" onClick={scrollToTop} className="lr-foot-top">
                  <ArrowUp size={14} aria-hidden="true" />
                  <span>Back to top</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="lr-footer-crowd-wrap" aria-hidden="true">
        <img
          src="/footer-crowd.svg"
          alt=""
          width="1440"
          height="240"
          loading="lazy"
          className="lr-footer-crowd-img"
        />
      </div>
    </footer>
  );
};

export default FooterSection;
