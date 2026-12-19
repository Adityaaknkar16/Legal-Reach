import React, { useRef, useEffect } from 'react';
import { MessageSquare } from 'lucide-react';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import { ChatHistorySkeleton, StairsLoader } from '../Skeleton';

const getDateLabel = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Today';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * Scrollable message canvas with date/sender grouping, pagination on scroll-up, and auto-scroll.
 * @param {Object} props
 * @param {Array<Object>} props.messages - Ordered message list.
 * @param {string} props.currentUserId - Current logged-in user ID.
 * @param {Object | null} props.peer - Active peer object.
 * @param {boolean} props.loading - Initial load state.
 * @param {boolean} props.loadingMore - Pagination load state.
 * @param {boolean} props.hasMore - True if older pages exist.
 * @param {() => void} props.onLoadMore - Triggers older message fetch.
 * @param {boolean} props.isPeerTyping - True when peer is typing.
 * @param {(msg: Object) => string} props.decryptText - Decrypts message text for display.
 * @param {boolean} props.isLawyer - Current user is a lawyer.
 * @param {(apptId: string, status: string) => void} props.onAppointmentAction - Handles Accept/Reschedule.
 * @param {(msg: Object) => void} props.onRetry - Retries failed message.
 */
const MessageList = ({
  messages,
  currentUserId,
  peer,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  isPeerTyping,
  decryptText,
  resolveMessage,
  isLawyer,
  onAppointmentAction,
  onRetry,
  onDelete
}) => {
  const panelRef = useRef(null);
  const bottomRef = useRef(null);
  const prevLenRef = useRef(0);

  useEffect(() => {
    if (messages.length > prevLenRef.current && !loadingMore) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevLenRef.current = messages.length;
  }, [messages.length, loadingMore, isPeerTyping]);

  const handleScroll = () => {
    const el = panelRef.current;
    if (!el || !hasMore || loadingMore) return;
    if (el.scrollTop < 48) {
      onLoadMore();
    }
  };

  if (!peer) {
    return (
      <div className="lr-messages-panel">
        <div className="lr-empty-chat">
          <MessageSquare size={38} color="#8e9892" />
          <div style={{ fontWeight: 600, color: 'var(--lr-black)' }}>Select a conversation to start</div>
          <div style={{ fontSize: '13px' }}>Choose a verified lawyer or client from the list.</div>
        </div>
      </div>
    );
  }

  return (
    <div ref={panelRef} className="lr-messages-panel" onScroll={handleScroll}>
      {loadingMore && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 6px' }}>
          <StairsLoader size="sm" color="var(--lr-green, #8c1d1e)" label="Loading earlier messages..." />
        </div>
      )}

      {loading ? (
        <ChatHistorySkeleton count={6} />
      ) : messages.length === 0 ? (
        <div className="lr-empty-chat">
          <div style={{ fontWeight: 600, color: 'var(--lr-black)' }}>No messages yet</div>
          <div style={{ fontSize: '13px' }}>Say hello to start your encrypted consultation.</div>
        </div>
      ) : (
        messages.map((msg, idx) => {
          const senderId = (msg.senderId || msg.sender || '').toString();
          const isMine = senderId === currentUserId || senderId === 'me';
          const prev = messages[idx - 1];
          const next = messages[idx + 1];
          const prevSender = prev ? (prev.senderId || prev.sender || '').toString() : null;
          const nextSender = next ? (next.senderId || next.sender || '').toString() : null;

          const dateLabel = getDateLabel(msg.createdAt);
          const prevDateLabel = prev ? getDateLabel(prev.createdAt) : null;
          const showDate = dateLabel !== prevDateLabel;
          const showAvatar = !isMine && (showDate || prevSender !== senderId);
          const showFooter = !next || getDateLabel(next.createdAt) !== dateLabel || nextSender !== senderId;

          const resolved = resolveMessage ? resolveMessage(msg) : null;
          const bubbleMessage = resolved
            ? {
                ...msg,
                decryptedAttachments: resolved.attachments || msg.attachments,
                decryptedAudioUrl: resolved.audioUrl || msg.audioUrl,
                audioKey: resolved.audioKey || null,
                audioMimeType: resolved.audioMimeType || 'audio/webm'
              }
            : msg;

          return (
            <React.Fragment key={msg._id || msg.tempId || idx}>
              {showDate && <div className="lr-date-separator">{dateLabel}</div>}
              <MessageBubble
                message={bubbleMessage}
                isMine={isMine}
                showAvatar={showAvatar}
                showFooter={showFooter}
                peer={peer}
                displayText={resolved ? resolved.text : decryptText(msg)}
                isLawyer={isLawyer}
                onAppointmentAction={onAppointmentAction}
                onRetry={onRetry}
                onDelete={onDelete}
              />
            </React.Fragment>
          );
        })
      )}

      {isPeerTyping && <TypingIndicator peerName={peer.name} />}
      <div ref={bottomRef} />
    </div>
  );
};

export default MessageList;
