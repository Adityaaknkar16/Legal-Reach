import React from 'react';
import {
  ArrowLeft,
  Pin,
  Archive,
  ArchiveRestore,
  Image as ImageIcon,
  FileText,
  Phone,
  Video,
  Lock,
  KeyRound
} from 'lucide-react';

/**
 * Active chat header displaying peer presence, security status, and consultation actions.
 * @param {Object} props
 * @param {Object} props.peer - Selected conversation partner.
 * @param {() => void} props.onBack - Mobile back handler.
 * @param {() => void} props.onTogglePin - Pins or unpins current conversation.
 * @param {boolean} [props.mediaActive=false] - Highlights shared media filter button when active.
 * @param {() => void} props.onOpenMedia - Opens shared media filter/modal.
 * @param {() => void} props.onOpenDocs - Opens shared documents/vault.
 * @param {() => void} props.onStartVoiceCall - Initiates audio call.
 * @param {() => void} props.onStartVideoCall - Initiates WebRTC video call.
 */
const formatLastSeen = (peer) => {
  if (peer?.online) return 'Online';
  if (!peer?.lastSeen) return 'Offline';
  if (typeof peer.lastSeen === 'string' && peer.lastSeen.startsWith('Last seen')) {
    return peer.lastSeen;
  }
  const dt = new Date(peer.lastSeen);
  if (Number.isNaN(dt.getTime())) return 'Offline';
  const mins = Math.floor((Date.now() - dt.getTime()) / 60000);
  if (mins < 1) return 'Last seen just now';
  if (mins < 60) return `Last seen ${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Last seen ${hrs}h ago`;
  return `Last seen ${dt.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
};

const ChatHeader = ({
  peer,
  onBack,
  onTogglePin,
  onToggleArchive,
  mediaActive = false,
  onOpenMedia,
  onOpenDocs,
  onStartVoiceCall,
  onStartVideoCall,
  chatEnv = null,
  onRotateChatKey = null,
  rotatingEnv = false
}) => {
  const initial = (peer?.name || 'U').trim().charAt(0).toUpperCase();
  const statusLabel = peer?.isTyping ? 'typing...' : formatLastSeen(peer);

  return (
    <header className="lr-chat-header">
      <div className="lr-header-peer">
        <button
          type="button"
          className="lr-header-icon-btn lr-mobile-back lr-tap-target"
          onClick={onBack}
          aria-label="Back to conversations"
          title="Back"
        >
          <ArrowLeft size={18} />
        </button>

        <div className="lr-avatar-wrap">
          <div className="lr-avatar-circle">
            {peer?.profilePic ? <img src={peer.profilePic} alt={peer.name} /> : initial}
          </div>
          {peer?.online && <span className="lr-online-dot" />}
        </div>

        <div style={{ minWidth: 0 }}>
          <h2 className="lr-header-title">{peer?.name}</h2>
          <div className="lr-header-status">
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: peer?.online ? 'var(--lr-green)' : 'var(--lr-grey-400)',
                display: 'inline-block'
              }}
            />
            <span style={{ color: peer?.isTyping ? 'var(--lr-green)' : undefined, fontWeight: peer?.isTyping ? 600 : undefined }}>
              {statusLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span
              title={
                chatEnv?.envFingerprint || peer?.envFingerprint
                  ? `Isolated Per-Chat Env: ${chatEnv?.envFingerprint || peer?.envFingerprint} (Key v${chatEnv?.keyVersion || peer?.keyVersion || 1})`
                  : peer?.e2eeKeyFingerprint
                    ? `End-to-End Encrypted (ECDH Key: ${peer.e2eeKeyFingerprint})`
                    : 'End-to-End Encrypted (ECDH + AES-256-GCM)'
              }
              style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--lr-grey-500)' }}
            >
              <Lock size={11} color="#3fbf6a" />
              {chatEnv?.envFingerprint || peer?.envFingerprint
                ? `Isolated · ${chatEnv?.envFingerprint || peer?.envFingerprint} (v${chatEnv?.keyVersion || peer?.keyVersion || 1})`
                : 'E2EE'}
            </span>
          </div>
        </div>
      </div>

      <div className="lr-header-actions">
        <button
          type="button"
          className={`lr-header-icon-btn lr-tap-target ${peer?.pinned ? 'is-pinned' : ''}`}
          onClick={onTogglePin}
          aria-label={peer?.pinned ? 'Unpin conversation' : 'Pin conversation'}
          title={peer?.pinned ? 'Unpin chat' : 'Pin chat'}
        >
          <Pin size={16} />
        </button>
        {onToggleArchive && (
          <button
            type="button"
            className={`lr-header-icon-btn lr-tap-target ${peer?.archived ? 'is-pinned' : ''}`}
            onClick={onToggleArchive}
            aria-label={peer?.archived ? 'Restore archived conversation' : 'Archive conversation'}
            title={peer?.archived ? 'Restore chat' : 'Archive chat'}
          >
            {peer?.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
          </button>
        )}
        <button
          type="button"
          className={`lr-header-icon-btn lr-tap-target ${mediaActive ? 'is-pinned' : ''}`}
          onClick={onOpenMedia}
          aria-label="Shared media"
          title={mediaActive ? 'Show all messages' : 'Filter shared media'}
        >
          <ImageIcon size={16} />
        </button>
        <button
          type="button"
          className="lr-header-icon-btn lr-tap-target"
          onClick={onOpenDocs}
          aria-label="Case documents"
          title="Case Documents Vault"
        >
          <FileText size={16} />
        </button>
        <button
          type="button"
          className="lr-header-icon-btn lr-tap-target"
          onClick={onStartVoiceCall}
          aria-label="Start voice call"
          title="Voice call"
        >
          <Phone size={16} />
        </button>
        <button
          type="button"
          className="lr-header-icon-btn lr-tap-target"
          onClick={onStartVideoCall}
          aria-label="Start video call"
          title="Video call"
        >
          <Video size={16} />
        </button>
        {onRotateChatKey && (
          <button
            type="button"
            className="lr-header-icon-btn lr-tap-target"
            onClick={onRotateChatKey}
            disabled={rotatingEnv}
            aria-label="Rotate isolated chat key"
            title={
              chatEnv?.envFingerprint
                ? `Rotate isolated chat key (Current: ${chatEnv.envFingerprint} · v${chatEnv.keyVersion || 1})`
                : 'Rotate isolated chat key'
            }
          >
            <KeyRound size={16} />
          </button>
        )}
      </div>
    </header>
  );
};

export default ChatHeader;
