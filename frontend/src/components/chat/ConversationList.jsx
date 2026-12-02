import React, { useRef } from 'react';
import { Search } from 'lucide-react';
import ConversationItem from './ConversationItem';
import { SkeletonBox, SkeletonCircle } from '../Skeleton';

/**
 * Scrollable conversation list panel with search input, keyboard navigation, and loading skeletons.
 * @param {Object} props
 * @param {Array<Object>} props.conversations - List of conversation items.
 * @param {string | null} props.selectedId - Active peer ID.
 * @param {string} props.searchQuery - Controlled search string.
 * @param {(query: string) => void} props.onSearchChange - Search change handler.
 * @param {(conv: Object) => void} props.onSelect - Conversation selection handler.
 * @param {boolean} props.loading - Shows skeletons while loading.
 * @param {(cipherText: string, peerId: string) => string} props.formatPreview - Decrypts/formats preview text.
 * @param {boolean} props.useMock - Whether mock preview mode is active.
 * @param {() => void} props.onToggleMock - Toggles mock preview mode.
 */
const ConversationList = ({
  conversations,
  selectedId,
  searchQuery,
  onSearchChange,
  onSelect,
  loading,
  formatPreview,
  useMock,
  onToggleMock
}) => {
  const listRef = useRef(null);

  const handleKeyDown = (e, index) => {
    const buttons = listRef.current?.querySelectorAll('[data-conv-item="true"]');
    if (!buttons?.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      buttons[(index + 1) % buttons.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
    }
  };

  const sorted = [...conversations].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  return (
    <section className="lr-conv-panel" aria-label="Conversations">
      <div className="lr-search-wrap">
        <Search size={16} className="lr-search-icon" />
        <input
          type="search"
          className="lr-search-input"
          placeholder="Search conversations..."
          aria-label="Search conversations"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="lr-conv-heading-row">
        <h1 className="lr-conv-heading">Messages</h1>
        <button
          type="button"
          className={`lr-demo-toggle ${useMock ? 'active' : ''}`}
          onClick={onToggleMock}
          aria-label={useMock ? 'Switch to live chats' : 'Preview demo chats'}
          title="Toggle UI preview with sample data"
        >
          {useMock ? 'Demo On' : 'Demo'}
        </button>
      </div>

      <div ref={listRef} className="lr-conv-scroll" role="list">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="lr-conv-row" style={{ cursor: 'default' }}>
              <SkeletonCircle size={44} />
              <div className="lr-skeleton-stack" style={{ gap: '6px' }}>
                <SkeletonBox width="60%" height="14px" />
                <SkeletonBox width="85%" height="12px" />
              </div>
            </div>
          ))
        ) : sorted.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--lr-grey-400)', fontSize: '13.5px' }}>
            No conversations found. Connect with a lawyer or click Demo to preview.
          </div>
        ) : (
          sorted.map((conv, index) => (
            <ConversationItem
              key={conv._id}
              conversation={conv}
              isSelected={conv._id === selectedId}
              previewText={formatPreview(conv.lastMessage, conv._id)}
              onSelect={() => onSelect(conv)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            />
          ))
        )}
      </div>
    </section>
  );
};

export default ConversationList;
