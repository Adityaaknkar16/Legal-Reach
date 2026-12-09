import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Keyboard, X } from 'lucide-react';
import './ShortcutHelpModal.css';

const SHORTCUTS = [
  {
    keys: ['Ctrl / Cmd', 'K'],
    description: 'Focus search bar or open lawyer search',
    control: 'Visible Search button / input'
  },
  {
    keys: ['↑', '↓'],
    description: 'Move between conversations in Messages',
    control: 'Conversation list buttons'
  },
  {
    keys: ['Enter'],
    description: 'Send message in composer',
    control: 'Send button'
  },
  {
    keys: ['Shift', 'Enter'],
    description: 'Add a line break without sending',
    control: 'Message input'
  },
  {
    keys: ['Ctrl / Cmd', 'Shift', 'M'],
    description: 'Toggle microphone mute during an active call',
    control: 'Mute mic button'
  },
  {
    keys: ['Esc'],
    description: 'Close open modals, image lightbox, or date pickers',
    control: 'Close (X) buttons'
  },
  {
    keys: ['?'],
    description: 'Toggle this keyboard shortcut help',
    control: 'Shortcuts (?) button in header'
  }
];

const isTypingElement = (target) => {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
};

const ShortcutHelpModal = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onToggleEvent = () => setOpen((prev) => !prev);
    window.addEventListener('lr:toggle-shortcuts', onToggleEvent);

    const onKeyDown = (e) => {
      const mod = e.metaKey || e.ctrlKey;

      // Ctrl/Cmd + K focuses current page search input or jumps to lawyer search
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchEl = document.querySelector('[data-shortcut-search="true"]');
        if (searchEl) {
          searchEl.focus();
          searchEl.select?.();
        } else {
          navigate('/find-lawyers?focusSearch=1');
        }
        return;
      }

      if (e.key === '?' && !mod && !e.altKey && !isTypingElement(e.target)) {
        e.preventDefault();
        setOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('lr:toggle-shortcuts', onToggleEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, navigate]);

  if (!open) return null;

  return (
    <div
      className="lr-shortcut-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lr-shortcut-title"
      onClick={() => setOpen(false)}
    >
      <div className="lr-shortcut-card" onClick={(e) => e.stopPropagation()}>
        <header className="lr-shortcut-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span className="lr-shortcut-badge">
              <Keyboard size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id="lr-shortcut-title">Keyboard Shortcuts</h2>
              <p>Every action also has a visible button on screen.</p>
            </div>
          </div>

          <button
            type="button"
            className="lr-shortcut-close lr-tap-target"
            onClick={() => setOpen(false)}
            aria-label="Close keyboard shortcuts"
          >
            <X size={18} />
          </button>
        </header>

        <ul className="lr-shortcut-list">
          {SHORTCUTS.map((item) => (
            <li key={item.description} className="lr-shortcut-row">
              <div>
                <div className="lr-shortcut-desc">{item.description}</div>
                <div className="lr-shortcut-ctrl">Button alternative: {item.control}</div>
              </div>
              <div className="lr-shortcut-keys" aria-label={item.keys.join(' plus ')}>
                {item.keys.map((k, idx) => (
                  <React.Fragment key={k}>
                    {idx > 0 && <span className="lr-key-plus">+</span>}
                    <kbd className="lr-kbd">{k}</kbd>
                  </React.Fragment>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default ShortcutHelpModal;
