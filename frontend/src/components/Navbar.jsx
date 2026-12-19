import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ArrowUpRight, HelpCircle, Menu, Search, X } from 'lucide-react';
import { disconnectSocket } from '../utils/socket';
import { resetChatState } from '../store/chatSlice';
import { clearE2eeSessionCaches } from '../utils/cryptoUtils';
import BrandCrest from './common/BrandCrest';
import './Navbar.css';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const user = getStoredUser();
  const token = localStorage.getItem('token');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    disconnectSocket();
    clearE2eeSessionCaches();
    dispatch(resetChatState());
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setMenuOpen(false);
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const isLawyer = Boolean(token && user?.role === 'lawyer');
  const navItems = isLawyer
    ? [
        { label: 'Home', path: '/' },
        { label: 'Practice', path: '/lawyer-dashboard' },
        { label: 'Client Desk', path: '/service' },
        { label: 'Messages', path: '/chat' },
        { label: 'Assistant', path: '/assistant' },
        { label: 'Directory', path: '/find-lawyers' },
        { label: 'About', path: '/about' }
      ]
    : [
        { label: 'Home', path: '/' },
        { label: 'Find Lawyers', path: '/find-lawyers' },
        { label: 'Services', path: '/service' },
        { label: 'Assistant', path: '/assistant' },
        ...(token && user?.role === 'client' ? [{ label: 'Dashboard', path: '/user-dashboard' }] : []),
        ...(token && user?.role === 'admin' ? [{ label: 'Admin', path: '/admin-panel' }] : []),
        ...(token && user ? [{ label: 'Messages', path: '/chat' }] : []),
        { label: 'About', path: '/about' }
      ];

  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <header className={`lr-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="lr-nav-inner">
        <Link to="/" className="lr-nav-brand" aria-label="LegalReach home">
          <BrandCrest size={38} className="lr-nav-crest" />
          <span className="lr-nav-wordmark">LegalReach</span>
        </Link>

        <nav className="lr-nav-links" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`lr-nav-link ${isActive(item.path) ? 'is-active' : ''}`}
              aria-current={isActive(item.path) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="lr-nav-actions">
          <button
            type="button"
            className="lr-nav-icon-btn lr-tap-target"
            onClick={() => navigate('/find-lawyers?focusSearch=1')}
            aria-label="Search lawyers (Ctrl+K)"
            title="Search lawyers (Ctrl+K)"
          >
            <Search size={17} />
          </button>
          <button
            type="button"
            className="lr-nav-icon-btn lr-tap-target"
            onClick={() => window.dispatchEvent(new CustomEvent('lr:toggle-shortcuts'))}
            aria-label="Keyboard shortcuts (?)"
            title="Keyboard shortcuts (?)"
          >
            <HelpCircle size={17} />
          </button>
          {token && user ? (
            <>
              <Link to="/edit-profile" className="lr-nav-account" title="Edit profile">
                {user.profilePic ? (
                  <img src={user.profilePic} alt="" className="lr-nav-avatar" />
                ) : (
                  <span className="lr-nav-avatar is-fallback">{initial}</span>
                )}
                <span className="lr-nav-account-name">{user.name}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="btn fx-97 is-ink is-sm">
                <span className="btn-label">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn fx-97 is-ink is-sm">
                <span className="btn-label">Sign in</span>
              </Link>
              <Link to="/signup" className="btn fx-97 is-solid is-sm">
                <span className="btn-label">
                  Get started
                  <ArrowUpRight size={15} />
                </span>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="lr-nav-toggle lr-tap-target"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`lr-nav-drawer ${menuOpen ? 'is-open' : ''}`}>
        {navItems.map((item, index) => (
          <Link
            key={item.path}
            to={item.path}
            className={`lr-nav-drawer-link ${isActive(item.path) ? 'is-active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <span className="lr-nav-drawer-index">{String(index + 1).padStart(2, '0')}</span>
            {item.label}
          </Link>
        ))}
        <div className="lr-nav-drawer-actions">
          {token && user ? (
            <button type="button" onClick={handleLogout} className="btn fx-97 is-solid is-block is-sm">
              <span className="btn-label">Sign out</span>
            </button>
          ) : (
            <>
              <Link to="/login" className="btn fx-97 is-ink is-block is-sm" onClick={() => setMenuOpen(false)}>
                <span className="btn-label">Sign in</span>
              </Link>
              <Link to="/signup" className="btn fx-97 is-solid is-block is-sm" onClick={() => setMenuOpen(false)}>
                <span className="btn-label">Get started</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
