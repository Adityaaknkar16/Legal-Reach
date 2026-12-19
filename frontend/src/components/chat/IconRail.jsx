import React from 'react';
import {
  Home,
  Plus,
  Inbox,
  Calendar,
  MessageSquare,
  Bot,
  FileText,
  Settings
} from 'lucide-react';
import BrandCrest from '../common/BrandCrest';

/**
 * Vertical icon navigation rail (desktop) and compact bottom bar (mobile).
 * @param {Object} props
 * @param {string} [props.activeTab='messages'] - Currently highlighted nav key.
 * @param {{ name?: string, role?: string, profilePic?: string } | null} props.user - Authenticated user summary.
 * @param {(path: string) => void} props.onNavigate - Route navigation handler.
 * @param {boolean} [props.mobile=false] - Renders bottom bar layout when true.
 */
const IconRail = ({ activeTab = 'messages', user, onNavigate, mobile = false }) => {
  const isLawyer = user?.role === 'lawyer';
  const dashboardPath =
    user?.role === 'admin'
      ? '/admin-panel'
      : isLawyer
        ? '/lawyer-dashboard'
        : '/user-dashboard';
  const navItems = [
    { key: 'home', label: 'Home', Icon: Home, path: '/' },
    isLawyer
      ? { key: 'new', label: 'Client Desk', Icon: Inbox, path: '/service' }
      : { key: 'new', label: 'New Consultation', Icon: Plus, path: '/find-lawyers' },
    {
      key: 'calendar',
      label: isLawyer ? 'Practice Workspace' : 'Appointments',
      Icon: Calendar,
      path: dashboardPath
    },
    { key: 'messages', label: 'Messages', Icon: MessageSquare, path: '/chat' },
    { key: 'assistant', label: 'Legal Assistant', Icon: Bot, path: '/assistant' }
  ];

  const initials = (user?.name || 'U').trim().charAt(0).toUpperCase();

  if (mobile) {
    return (
      <nav className="lr-mobile-bottom-nav" aria-label="Chat navigation">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`lr-rail-btn ${activeTab === item.key ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.path)}
            aria-label={item.label}
            title={item.label}
          >
            <item.Icon size={18} />
          </button>
        ))}
        <button
          type="button"
          className="lr-rail-btn"
          onClick={() => onNavigate('/edit-profile')}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={18} />
        </button>
      </nav>
    );
  }

  return (
    <aside className="lr-icon-rail" aria-label="Primary navigation">
      <button
        type="button"
        className="lr-rail-logo"
        onClick={() => onNavigate('/')}
        aria-label="LegalReach Home"
        title="LegalReach"
      >
        <BrandCrest size={44} fallback="scale" />
      </button>

      <div className="lr-rail-group">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`lr-rail-btn ${activeTab === item.key ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.path)}
            aria-label={item.label}
            title={item.label}
          >
            <item.Icon size={18} />
          </button>
        ))}
      </div>

      <div className="lr-rail-group">
        <button
          type="button"
          className="lr-rail-btn"
          onClick={() => onNavigate(dashboardPath)}
          aria-label="Invoices and Case Documents"
          title="Case Documents & Invoices"
        >
          <FileText size={18} />
        </button>
        <button
          type="button"
          className="lr-rail-btn"
          onClick={() => onNavigate('/edit-profile')}
          aria-label="Account Settings"
          title="Account Settings"
        >
          <Settings size={18} />
        </button>
        <button
          type="button"
          className="lr-rail-avatar"
          onClick={() => onNavigate('/edit-profile')}
          aria-label="Profile"
          title={user?.name || 'Profile'}
        >
          {user?.profilePic ? (
            <img src={user.profilePic} alt={user.name || 'User'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            initials
          )}
        </button>
      </div>
    </aside>
  );
};

export default IconRail;
