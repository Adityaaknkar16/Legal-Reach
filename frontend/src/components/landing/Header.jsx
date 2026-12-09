import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'For lawyers', href: '#for-lawyers' },
  { label: 'FAQ', href: '#faq' }
];

const Header = ({ theme, onToggleTheme }) => {
  const [menuOpen, setMenuOpen] = useState(false);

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
            <span className="lp-brand-mark" aria-hidden="true">
              LR
            </span>
            <span>LegalReach</span>
          </Link>

          <nav className="lp-nav-desktop" aria-label="Landing page sections">
            {NAV_LINKS.map((item) => (
              <a key={item.href} href={item.href} className="lp-nav-link">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="lp-header-actions">
            <button
              type="button"
              className="lp-icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="lp-desktop-ctas">
              <Link to="/login" className="lp-btn-secondary">
                Log in
              </Link>
              <Link to="/find-lawyers" className="lp-btn-primary">
                Find a lawyer
              </Link>
            </div>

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
        </div>

        {menuOpen && (
          <nav id="lp-mobile-drawer" className="lp-mobile-menu" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="lp-mobile-link"
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
            <div className="lp-mobile-ctas">
              <Link to="/login" className="lp-btn-secondary" onClick={() => setMenuOpen(false)}>
                Log in
              </Link>
              <Link to="/find-lawyers" className="lp-btn-primary" onClick={() => setMenuOpen(false)}>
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
