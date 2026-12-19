import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Scale,
  UserCheck
} from 'lucide-react';
import StairsLoader from '../common/StairsLoader';

/**
 * Safely renders inline bold spans (**text**) and citation tokens ([1]) without raw HTML injection.
 */
function renderInlineFormatted(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|\[\d+\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (/^\[\d+\]$/.test(part)) {
      return (
        <span key={idx} className="lra-inline-cite">
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedAnswer({ text }) {
  const blocks = String(text || '').split(/\n{2,}/);
  return (
    <div className="lra-answer-body">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter(Boolean);
        const isBulletGroup = lines.every((l) => /^([•\-*])\s+/.test(l.trim()));
        if (isBulletGroup && lines.length > 0) {
          return (
            <ul key={bIdx} className="lra-answer-list">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineFormatted(line.trim().replace(/^([•\-*])\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {renderInlineFormatted(line)}
                {lIdx < lines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const CitationPanel = ({ citations = [], compact = false }) => {
  const [expanded, setExpanded] = useState(!compact);

  if (!citations || citations.length === 0) return null;

  return (
    <div className="lra-citations">
      <button
        type="button"
        className="lra-citations-toggle"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        <span className="lra-citations-heading">
          <BookOpen size={13} aria-hidden="true" />
          Retrieved Sources ({citations.length})
        </span>
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      {expanded && (
        <div className="lra-citations-list">
          {citations.map((item) => (
            <div key={item.id || item.index} className="lra-citation-item">
              <div className="lra-citation-meta">
                <span className="lra-citation-badge">[{item.index}]</span>
                {item.sourceDocument && (
                  <span className="lra-citation-doc">{item.sourceDocument}</span>
                )}
                <span className="lra-citation-topic">{item.topic}</span>
                {item.citation && <span className="lra-citation-statute">{item.citation}</span>}
              </div>
              <div className="lra-citation-title">{item.title}</div>
              {!compact && item.excerpt && <p className="lra-citation-excerpt">{item.excerpt}</p>}
              {item.findLawyersUrl && (
                <Link to={item.findLawyersUrl} className="lra-citation-link">
                  Browse verified{' '}
                  {item.topic === 'LegalReach Platform' || item.topic === 'Constitutional Law'
                    ? 'advocates'
                    : `${item.topic} lawyers`}
                  <ArrowRight size={12} aria-hidden="true" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AssistantTranscript = ({
  messages = [],
  starters = [],
  loading = false,
  error = '',
  onSelectStarter,
  onRetryLast,
  compact = false
}) => {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');

  return (
    <div className={`lra-transcript ${compact ? 'is-compact' : ''}`} role="log" aria-live="polite">
      {messages.length === 0 ? (
        <div className="lra-empty">
          <div className="lra-empty-mark" aria-hidden="true">
            <Scale size={20} />
          </div>
          <h2 className="lra-empty-title">Indian Legal Reference Assistant</h2>
          <p className="lra-empty-sub">
            Ask a question in plain words. Responses retrieve statutory references, preparation steps, and matching Bar-verified practice areas.
          </p>

          <div className="lra-starter-grid">
            {(compact ? starters.slice(0, 3) : starters).map((starter) => (
              <button
                key={starter.label}
                type="button"
                className="lra-starter-btn"
                onClick={() => onSelectStarter?.(starter)}
                disabled={loading}
              >
                <span className="lra-starter-topic">{starter.topic}</span>
                <span className="lra-starter-label">{starter.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="lra-messages-stack">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`lra-msg ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}
            >
              {msg.role === 'user' ? (
                <div className="lra-user-bubble">
                  {msg.topic && <span className="lra-user-topic">{msg.topic}</span>}
                  <p>{msg.text}</p>
                </div>
              ) : (
                <article className="lra-assistant-card" aria-label="Assistant response">
                  <div className="lra-assistant-head">
                    <span className="lra-assistant-label">
                      <Scale size={13} aria-hidden="true" />
                      LegalReach Legal Reference
                    </span>
                    <span
                      className={`lra-mode-tag${
                        msg.mode === 'scope-guard' || msg.outOfScope ? ' is-guard' : ''
                      }`}
                    >
                      {msg.mode === 'scope-guard' || msg.outOfScope
                        ? 'Legal Scope Only'
                        : msg.mode === 'gemini-rag' || msg.mode === 'openai-rag'
                          ? 'AI Guide'
                          : 'Law Index'}
                    </span>
                  </div>

                  <FormattedAnswer text={msg.text} />

                  <CitationPanel citations={msg.citations} compact={compact} />

                  {Array.isArray(msg.matchedAdvocates) && msg.matchedAdvocates.length > 0 && (
                    <div className="lra-advocates-strip">
                      <div className="lra-advocates-heading">
                        <UserCheck size={13} aria-hidden="true" />
                        Verified Directory Matches
                      </div>
                      <div className="lra-advocates-row">
                        {msg.matchedAdvocates.map((adv) => (
                          <Link key={adv.id} to={`/lawyer/${adv.id}`} className="lra-advocate-chip">
                            <span className="lra-advocate-name">{adv.name}</span>
                            <span className="lra-advocate-meta">
                              {adv.specialization}
                              {adv.city ? ` · ${adv.city}` : ''}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              )}
            </div>
          ))}

          {loading && (
            <div className="lra-msg is-assistant">
              <div className="lra-loading-card">
                <StairsLoader size="sm" color="#8c1d1e" label="Searching legal references..." />
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="lra-error-banner" role="alert">
          <div className="lra-error-copy">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
          {lastUserMsg && onRetryLast && (
            <button
              type="button"
              className="lra-retry-btn"
              onClick={() => onRetryLast(lastUserMsg.text, lastUserMsg.topic || '')}
              disabled={loading}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
};

export default AssistantTranscript;
