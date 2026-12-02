import React from 'react';

/**
 * Responsive 3-column floating chat container with mobile bottom navigation support.
 * @param {Object} props
 * @param {boolean} props.hasActiveConversation - Controls mobile view switch between list and chat panel.
 * @param {React.ReactNode} props.rail - Far-left vertical icon navigation rail.
 * @param {React.ReactNode} props.sidebar - Conversation list panel.
 * @param {React.ReactNode} props.main - Active chat panel.
 * @param {React.ReactNode} [props.mobileNav] - Bottom navigation shown on small viewports.
 */
const ChatLayout = ({ hasActiveConversation, rail, sidebar, main, mobileNav }) => {
  return (
    <div className="lr-chat-backdrop">
      <div className={`lr-chat-shell ${hasActiveConversation ? 'has-active' : ''}`}>
        {rail}
        {sidebar}
        {main}
      </div>
      {mobileNav}
    </div>
  );
};

export default ChatLayout;
