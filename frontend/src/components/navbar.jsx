import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { User, LogOut, Menu, X, ArrowUpRight } from 'lucide-react';
import './Navbar.css';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const token = localStorage.getItem('token');

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setMenuOpen(false);
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'Find Lawyers', path: '/find-lawyers' },
    { label: 'Services', path: '/service' }
  ];

  if (token && user?.role === 'lawyer') {
    navItems.push({ label: 'Dashboard', path: '/lawyer-dashboard' });
  } else if (token && user?.role === 'client') {
    navItems.push({ label: 'Dashboard', path: '/user-dashboard' });
  } else if (token && user?.role === 'admin') {
    navItems.push({ label: 'Admin', path: '/admin-panel' });
  }

  if (token && user) {
    navItems.push({ label: 'Messages', path: '/chat' });
  }

  navItems.push({ label: 'About Us', path: '/about' });

  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <>
      <header className="lr-navbar-wrapper">
        <nav className="lr-navbar-pill" aria-label="Main navigation">
          <Link
            to="/"
            className="lr-nav-brand"
            aria-label="LegalReach Home"
            title="LegalReach"
          >
            LR
          </Link>

          <div className="lr-nav-links">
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
          </div>

          <div className="lr-nav-auth">
            {token && user ? (
              <>
                <Link to="/edit-profile" className="lr-nav-profile" title="Edit Profile">
                  {user.profilePic ? (
                    <img src={user.profilePic} alt={user.name} className="lr-nav-avatar-img" />
                  ) : (
                    <span className="lr-nav-avatar-fallback">{initial}</span>
                  )}
                  <span>{user.name}</span>
                </Link>
                <button type="button" onClick={handleLogout} className="lr-nav-cta is-logout">
                  <LogOut size={14} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={`lr-nav-link ${isActive('/login') ? 'is-active' : ''}`}
                >
                  Login
                </Link>
                <Link to="/signup" className="lr-nav-cta">
                  Get Started
                  <ArrowUpRight size={15} />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="lr-nav-toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>
      </header>

      {menuOpen && (
        <div className="lr-nav-mobile-menu" role="navigation" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`lr-nav-link ${isActive(item.path) ? 'is-active' : ''}`}
            >
              {item.label}
            </Link>
          ))}

          <div className="lr-nav-mobile-divider" />

          <div className="lr-nav-mobile-actions">
            {token && user ? (
              <>
                <Link to="/edit-profile" className="lr-nav-profile">
                  {user.profilePic ? (
                    <img src={user.profilePic} alt={user.name} className="lr-nav-avatar-img" />
                  ) : (
                    <span className="lr-nav-avatar-fallback">
                      <User size={13} />
                    </span>
                  )}
                  <span>{user.name}</span>
                </Link>
                <button type="button" onClick={handleLogout} className="lr-nav-cta is-logout">
                  <LogOut size={14} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="lr-nav-link">
                  Login
                </Link>
                <Link to="/signup" className="lr-nav-cta">
                  Get Started
                  <ArrowUpRight size={15} />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
