import React from 'react';
import { Pin, CheckCheck } from 'lucide-react';

const formatTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/**
 * Single conversation row showing avatar, online indicator, pin, preview/typing, and status/unread count.
 * @param {Object} props
 * @param {Object} props.conversation - Conversation record.
 * @param {boolean} props.isSelected - Active selection highlight.
 * @param {string} props.previewText - Decrypted preview string.
 * @param {() => void} props.onSelect - Click/activate handler.
 * @param {(e: React.KeyboardEvent) => void} [props.onKeyDown] - Keyboard arrow navigation handler.
 */
const ConversationItem = ({ conversation, isSelected, previewText, onSelect, onKeyDown }) => {
  const { name, profilePic, online, pinned, unreadCount, isTyping, lastMessage } = conversation;
  const initial = (name || 'U').trim().charAt(0).toUpperCase();
  const isRead = lastMessage?.status === 'read' && unreadCount === 0;

  return (
    <button
      type="button"
      data-conv-item="true"
      role="listitem"
      className={`lr-conv-row ${isSelected ? 'is-selected' : ''}`}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      aria-current={isSelected ? 'true' : undefined}
    >
      <div className="lr-avatar-wrap">
        <div className="lr-avatar-circle">
          {profilePic ? <img src={profilePic} alt={name} /> : initial}
        </div>
        {online && <span className="lr-online-dot" aria-label="Online" />}
      </div>

      <div className="lr-conv-meta">
        <div className="lr-conv-top">
          <span className="lr-conv-name">
            {pinned && <Pin size={12} color="#66706a" aria-label="Pinned" />}
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
          </span>
          <span className="lr-conv-time">{formatTime(lastMessage?.createdAt)}</span>
        </div>

        <div className="lr-conv-bottom">
          <span className={`lr-conv-preview ${isTyping ? 'is-typing' : ''}`}>
            {isTyping ? 'is typing...' : previewText || 'Start a consultation'}
          </span>

          {unreadCount > 0 ? (
            <span className="lr-unread-badge" aria-label={`${unreadCount} unread messages`}>
              {unreadCount}
            </span>
          ) : isRead ? (
            <CheckCheck size={15} color="#3fbf6a" aria-label="Read" style={{ flexShrink: 0 }} />
          ) : null}
        </div>
      </div>
    </button>
  );
};

export default ConversationItem;
