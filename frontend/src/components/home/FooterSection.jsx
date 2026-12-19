import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Award, CheckCircle2, Scale, ShieldCheck } from 'lucide-react';
import BrandCrest from '../common/BrandCrest';
import './FooterSection.css';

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

const VALUES = [
  { icon: Scale, label: 'Professionalism' },
  { icon: ShieldCheck, label: 'Reliability' },
  { icon: CheckCircle2, label: 'Accountability' },
  { icon: Award, label: 'Results' }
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
            <Link to="/" className="lr-foot-brand" aria-label="Legal-Reach landing page">
              <BrandCrest size={48} className="lr-foot-crest" />
              <span className="lr-foot-wordmark">Legal-Reach</span>
            </Link>

            <div>
              <p className="lr-footer-tagline">
                Direct access to verified legal counsel, encrypted consultations, and constitutional
                context.
              </p>
              <div className="lr-footer-utility-row">
                <a href="mailto:support@legalreach.in" className="lr-footer-utility-link">
                  support@legalreach.in
                </a>
                <a
                  href="https://github.com/Adityaaknkar16/Legal-Reach"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lr-footer-utility-link"
                >
                  <span>GitHub</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
                <button type="button" onClick={scrollToTop} className="lr-foot-top">
                  <ArrowUp size={14} aria-hidden="true" />
                  <span>Back to top</span>
                </button>
              </div>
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

          <nav className="lr-footer-col" aria-label="For Professionals">
            <h2>For Professionals</h2>
            <ul>
              {PROFESSIONAL_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="lr-footer-col" aria-label="Resources">
            <h2>Resources</h2>
            <ul>
              {RESOURCE_LINKS.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="lr-footer-crowd-wrap">
        <div className="lr-footer-values-bar">
          {VALUES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="lr-footer-value-item">
                <Icon size={20} strokeWidth={1.6} className="lr-footer-value-icon" aria-hidden="true" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
        <p className="lr-footer-bottom-legal">
          &copy; Legal-Reach. Legal-Reach is a technology platform connecting clients with
          independent lawyers and is not a law firm.
        </p>
      </div>
    </footer>
  );
};

export default FooterSection;
