import React, { useEffect } from 'react';
import { Phone, PhoneOff, Video, Lock } from 'lucide-react';
import './CallModal.css';

/**
 * Full-screen/modal incoming call alert with pulsing avatar, 30s countdown, Accept and Decline.
 */
const IncomingCallModal = ({
  callerName,
  callType,
  countdown,
  onAccept,
  onDecline
}) => {
  const initial = (callerName || 'L').trim().charAt(0).toUpperCase();
  const isVideo = callType !== 'audio';

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onDecline?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDecline]);

  return (
    <div className="lr-incoming-backdrop" role="dialog" aria-modal="true" aria-label="Incoming call">
      <div className="lr-incoming-card">
        <div className="lr-incoming-avatar-ring">{initial}</div>

        <span className="lr-incoming-badge">
          {isVideo ? <Video size={13} /> : <Phone size={13} />}
          <span>Incoming {isVideo ? 'Video' : 'Voice'} Consultation</span>
        </span>

        <h2 className="lr-incoming-name">{callerName || 'Consultation Peer'}</h2>
        <p className="lr-incoming-sub">
          <Lock size={11} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
          Peer-to-peer WebRTC · Auto-declines in {countdown}s
        </p>

        <div className="lr-incoming-actions">
          <div className="lr-call-action-wrap">
            <button
              type="button"
              className="lr-call-circle-btn is-decline"
              onClick={onDecline}
              aria-label="Decline call"
            >
              <PhoneOff size={24} />
            </button>
            <span>Decline</span>
          </div>

          <div className="lr-call-action-wrap">
            <button
              type="button"
              className="lr-call-circle-btn is-accept"
              onClick={onAccept}
              aria-label="Accept call"
            >
              {isVideo ? <Video size={24} /> : <Phone size={24} />}
            </button>
            <span>Accept</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncomingCallModal;
