import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight, Archive } from 'lucide-react';
import ConversationItem from './ConversationItem';
import { SkeletonBox, SkeletonCircle, StairsLoader } from '../Skeleton';

/**
 * Scrollable conversation list panel with search (Ctrl+K), keyboard arrow navigation, archived toggle, and empty state CTA.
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
  onToggleMock,
  showArchived = false,
  onToggleShowArchived,
  archivedCount = 0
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
        <Search size={16} className="lr-search-icon" aria-hidden="true" />
        <input
          type="search"
          data-shortcut-search="true"
          className="lr-search-input"
          placeholder="Search conversations... (Ctrl+K)"
          aria-label="Search conversations"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      <div className="lr-conv-heading-row">
        <h1 className="lr-conv-heading">Messages</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {(archivedCount > 0 || showArchived) && (
            <button
              type="button"
              className={`lr-demo-toggle ${showArchived ? 'active' : ''}`}
              onClick={onToggleShowArchived}
              aria-label={showArchived ? 'Hide archived chats' : 'Show archived chats'}
              title={showArchived ? 'Show active conversations' : `View ${archivedCount} archived`}
            >
              <Archive size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
              {showArchived ? 'Active' : `Archived (${archivedCount})`}
            </button>
          )}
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
      </div>

      <div ref={listRef} className="lr-conv-scroll" role="list">
        {loading ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 8px 6px' }}>
              <StairsLoader size="sm" color="var(--lr-green, #8c1d1e)" label="Loading conversations..." />
            </div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="lr-conv-row" style={{ cursor: 'default' }}>
                <SkeletonCircle size={44} />
                <div className="lr-skeleton-stack" style={{ gap: '6px' }}>
                  <SkeletonBox width="60%" height="14px" />
                  <SkeletonBox width="85%" height="12px" />
                </div>
              </div>
            ))}
          </>
        ) : sorted.length === 0 ? (
          <div className="lr-conv-empty">
            <div style={{ fontWeight: 600, color: 'var(--lr-black)', fontSize: '14px' }}>
              {showArchived
                ? 'No archived conversations'
                : searchQuery.trim()
                  ? 'No matches found'
                  : 'No active consultations yet'}
            </div>
            <p style={{ margin: '6px 0 14px', color: 'var(--lr-grey-500)', fontSize: '13px', lineHeight: 1.45 }}>
              {searchQuery.trim()
                ? 'Clear your search query or inspect archived chats.'
                : 'Connect with a verified advocate to start private encrypted chat and calls.'}
            </p>
            {searchQuery.trim() ? (
              <button type="button" className="lr-demo-toggle active" onClick={() => onSearchChange('')}>
                Clear search
              </button>
            ) : (
              <Link to="/find-lawyers" className="lr-conv-cta-btn lr-tap-target">
                <span>Find a lawyer</span>
                <ArrowRight size={15} />
              </Link>
            )}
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
