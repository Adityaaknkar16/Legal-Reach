import React from 'react';
import {
  Check,
  CheckCheck,
  Calendar,
  Clock,
  Phone,
  Video,
  PhoneMissed,
  Trash2
} from 'lucide-react';
import { formatCallDuration } from '../../utils/webrtc';
import { getMessageTickMeta } from '../../state/messageMachine';
import VoiceMessage from './VoiceMessage';
import SummaryCard from './SummaryCard';
import AttachmentGrid from './AttachmentGrid';

/**
 * Renders a single message bubble in any supported message type.
 * @param {Object} props
 * @param {Object} props.message - Normalized message object.
 * @param {boolean} props.isMine - True when sent by the current user.
 * @param {boolean} props.showAvatar - Shows peer avatar for the first item in a received group.
 * @param {boolean} props.showFooter - Shows timestamp and delivery tick at the end of a group.
 * @param {Object} [props.peer] - Conversation peer metadata.
 * @param {string} props.displayText - Decrypted message text.
 * @param {boolean} props.isLawyer - Enables Accept / Reschedule actions on appointment cards.
 * @param {(apptId: string, status: string) => void} [props.onAppointmentAction] - Appointment status handler.
 * @param {(msg: Object) => void} [props.onRetry] - Retries failed optimistic message.
 */
const MessageBubble = ({
  message,
  isMine,
  showAvatar,
  showFooter,
  peer,
  displayText,
  isLawyer,
  onAppointmentAction,
  onRetry,
  onDelete
}) => {
  const peerInitial = (peer?.name || 'U').trim().charAt(0).toUpperCase();
  const timeStr = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';
  const tickMeta = getMessageTickMeta(message.sendFailed ? 'failed' : message.status);

  const displayAttachments = message.decryptedAttachments || message.attachments;
  const resolvedAudioUrl = message.decryptedAudioUrl || message.audioUrl;

  const renderContent = () => {
    if (message.type === 'voice' && resolvedAudioUrl) {
      return (
        <VoiceMessage
          audioUrl={resolvedAudioUrl}
          audioKey={message.audioKey || null}
          audioMimeType={message.audioMimeType || 'audio/webm'}
          duration={message.duration}
        />
      );
    }
    if (message.type === 'summary') {
      return <SummaryCard text={displayText} stats={message.stats} />;
    }
    if ((message.type === 'attachments' || displayAttachments?.length > 0) && displayAttachments?.length > 0) {
      return <AttachmentGrid caption={displayText} attachments={displayAttachments} />;
    }
    if (message.type === 'appointment' && message.appointmentData) {
      const appt = message.appointmentData;
      return (
        <div className={`lr-bubble ${isMine ? 'is-sent' : 'is-received'}`} style={{ minWidth: '240px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, marginBottom: '6px' }}>
            <Calendar size={15} />
            <span>{appt.title || 'Consultation Appointment'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', opacity: 0.85, marginBottom: '8px' }}>
            <Clock size={13} />
            <span>{appt.date} at {appt.time}</span>
          </div>
          {displayText && <div style={{ fontSize: '13px', marginBottom: '8px' }}>{displayText}</div>}
          {isLawyer && appt.status === 'pending' ? (
            <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                className="lr-demo-toggle active"
                onClick={() => onAppointmentAction?.(appt.appointmentId, 'confirmed')}
              >
                Accept
              </button>
              <button
                type="button"
                className="lr-demo-toggle"
                onClick={() => onAppointmentAction?.(appt.appointmentId, 'cancelled')}
              >
                Reschedule
              </button>
            </div>
          ) : (
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--lr-green)', textTransform: 'uppercase' }}>
              {appt.status || 'pending'}
            </span>
          )}
        </div>
      );
    }

    if (message.type === 'call') {
      const status = message.callData?.status || 'completed';
      const isVideoCall = message.callData?.callType !== 'audio';
      const isMissedOrDeclined = status === 'missed' || status === 'declined';
      return (
        <div
          className={`lr-bubble lr-call-log-pill ${isMine ? 'is-sent' : 'is-received'} ${
            isMissedOrDeclined ? 'is-missed' : ''
          }`}
        >
          <span className={`lr-call-log-icon ${isMissedOrDeclined ? 'is-missed' : ''}`}>
            {isMissedOrDeclined ? (
              <PhoneMissed size={15} />
            ) : isVideoCall ? (
              <Video size={15} />
            ) : (
              <Phone size={15} />
            )}
          </span>
          <div>
            <div style={{ fontWeight: 600, fontSize: '13.5px' }}>
              {displayText || (isVideoCall ? 'Video call' : 'Voice call')}
            </div>
            {message.callData?.duration > 0 && (
              <div style={{ fontSize: '11.5px', opacity: 0.78 }}>
                Duration: {formatCallDuration(message.callData.duration)}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className={`lr-bubble ${isMine ? 'is-sent' : 'is-received'} ${message.sendFailed ? 'is-failed' : ''}`}>
        {displayText}
      </div>
    );
  };

  return (
    <div className={`lr-msg-group-row ${isMine ? 'is-mine' : ''}`}>
      {!isMine && (
        <div className="lr-msg-avatar-slot">
          {showAvatar && (
            <div className="lr-msg-mini-avatar">
              {peer?.profilePic ? (
                <img src={peer.profilePic} alt={peer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                peerInitial
              )}
            </div>
          )}
        </div>
      )}

      <div className="lr-msg-bubble-col">
        <div className="lr-msg-bubble-row-actions">
          {renderContent()}
          {isMine && !message.sendFailed && message.type !== 'call' && onDelete && (
            <button
              type="button"
              className="lr-msg-delete-btn"
              onClick={() => onDelete(message)}
              aria-label="Delete message"
              title="Delete message (can undo for 5s)"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {(showFooter || message.sendFailed || message.status === 'sending' || message.status === 'failed') && (
          <div className="lr-msg-footer">
            <span>{timeStr}</span>
            {isMine && tickMeta.icon === 'clock' && (
              <Clock size={12} color={tickMeta.color} aria-label={tickMeta.label} />
            )}
            {isMine && tickMeta.icon === 'check' && (
              <Check size={14} color={tickMeta.color} aria-label={tickMeta.label} />
            )}
            {isMine && tickMeta.icon === 'check-double' && (
              <CheckCheck size={14} color={tickMeta.color} aria-label={tickMeta.label} />
            )}
            {tickMeta.icon === 'failed' && (
              <button type="button" className="lr-retry-btn" onClick={() => onRetry?.(message)}>
                Failed, tap to retry
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
