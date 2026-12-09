import React from 'react';

/**
 * Animated typing indicator bubble shown when peer is actively composing.
 * @param {Object} props
 * @param {string} [props.peerName] - Name of the typing participant for screen readers.
 */
const TypingIndicator = ({ peerName = 'Participant' }) => {
  return (
    <div
      className="lr-msg-group-row"
      role="status"
      aria-label={`${peerName} is typing`}
      style={{ transition: 'opacity var(--lr-duration-toast, 220ms) ease' }}
    >
      <div className="lr-msg-avatar-slot" />
      <div className="lr-typing-bubble">
        <span className="lr-typing-dot" />
        <span className="lr-typing-dot" />
        <span className="lr-typing-dot" />
      </div>
    </div>
  );
};

export default TypingIndicator;
