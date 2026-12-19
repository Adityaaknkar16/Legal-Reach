import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  RotateCcw,
  Send,
  ShieldCheck,
  X
} from 'lucide-react';
import { useLegalAssistant } from '../components/assistant/useLegalAssistant';
import AssistantTranscript from '../components/assistant/AssistantTranscript';
import StairsLoader from '../components/common/StairsLoader';
import BrandCrest from '../components/common/BrandCrest';
import '../components/assistant/AssistantShared.css';
import './AssistantPage.css';

const AssistantPage = () => {
  const {
    messages,
    topics,
    starters,
    documents,
    selectedTopic,
    setSelectedTopic,
    providerMode,
    loading,
    error,
    askQuestion,
    clearConversation,
    fetchSourceDocument
  } = useLegalAssistant();

  const [input, setInput] = useState('');
  const [docModal, setDocModal] = useState(null);

  useEffect(() => {
    document.title = 'Legal-Reach AI Assistant | Legal-Reach';
  }, []);

  useEffect(() => {
    if (!docModal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDocModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docModal]);

  const handleOpenDocument = async (docItem) => {
    setDocModal({ loading: true, title: docItem.title, content: '', error: '' });
    try {
      const data = await fetchSourceDocument(docItem.slug);
      setDocModal({
        loading: false,
        title: data?.title || docItem.title,
        content: data?.content || '',
        error: ''
      });
    } catch {
      setDocModal({
        loading: false,
        title: docItem.title,
        content: '',
        error: 'Unable to load source document right now.'
      });
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (trimmed.length < 2 || loading) return;
    setInput('');
    await askQuestion(trimmed);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleStarterSelect = async (starter) => {
    if (loading) return;
    setSelectedTopic(starter.topic || '');
    await askQuestion(starter.question, starter.topic || '');
  };

  const modeBadgeLabel =
    providerMode === 'gemini-hybrid' ||
    providerMode === 'gemini-rag' ||
    providerMode === 'openai-hybrid' ||
    providerMode === 'openai-rag'
      ? 'AI Legal Guide'
      : 'Indian Law Index';

  return (
    <main className="lra-page" id="main-content" tabIndex={-1}>
      <section className="lra-hero">
        <div className="lra-shell lra-hero-inner">
          <div>
            <span className="lra-eyebrow">
              <BrandCrest size={22} fallback="scale" />
              General Legal Reference &middot; Not Legal Advice
            </span>
            <h1 className="lra-hero-title">Legal-Reach AI Assistant</h1>
            <p className="lra-hero-sub">
              Ask questions in plain language and get context grounded in the Constitution of India.
            </p>
          </div>

          <div className="lra-hero-actions">
            <Link to="/find-lawyers" className="lra-btn-primary">
              Find a verified lawyer
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/chat" className="lra-btn-outline-light">
              Open encrypted chat
            </Link>
          </div>
        </div>
      </section>

      <section className="lra-workspace-section">
        <div className="lra-shell lra-workspace-grid">
          <aside className="lra-sidebar" aria-label="Legal topics and session controls">
            <div className="lra-side-card">
              <div className="lra-side-head">
                <span className="lra-side-title">
                  <BookOpen size={14} aria-hidden="true" />
                  Focus Practice Area
                </span>
                <span className="lra-side-mode">{modeBadgeLabel}</span>
              </div>

              <div className="lra-topic-pills" role="group" aria-label="Filter reference topic">
                <button
                  type="button"
                  className={`lra-topic-pill ${selectedTopic === '' ? 'is-active' : ''}`}
                  onClick={() => setSelectedTopic('')}
                >
                  All Legal Topics
                </button>
                {topics.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    className={`lra-topic-pill ${selectedTopic === topic ? 'is-active' : ''}`}
                    onClick={() => setSelectedTopic((prev) => (prev === topic ? '' : topic))}
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>

            <div className="lra-side-card">
              <div className="lra-side-head">
                <span className="lra-side-title">
                  <FileText size={14} aria-hidden="true" />
                  Indexed Reference Documents
                </span>
              </div>
              <div className="lra-doc-list">
                {documents.map((doc) => (
                  <div key={doc.slug} className="lra-doc-item">
                    <div className="lra-doc-title">{doc.title}</div>
                    <div className="lra-doc-meta">
                      {doc.topic} &middot; {doc.chunkCount} sections indexed
                    </div>
                    <button
                      type="button"
                      className="lra-doc-btn"
                      onClick={() => handleOpenDocument(doc)}
                    >
                      Read source document
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lra-side-note">
              <ShieldCheck size={16} aria-hidden="true" />
              <p>
                Informational only — grounded in the Constitution of India. Always consult a verified
                lawyer on Legal-Reach for formal legal advice.
              </p>
            </div>
          </aside>

          <div className="lra-chat-panel">
            <div className="lra-panel-topbar">
              <div>
                <div className="lra-panel-heading">Reference Consultation Thread</div>
                <div className="lra-panel-meta">
                  {selectedTopic ? `Topic scope: ${selectedTopic}` : 'Scope: All practice areas & platform help'}
                </div>
              </div>

              <button
                type="button"
                className="lra-clear-btn"
                onClick={clearConversation}
                disabled={messages.length === 0 || loading}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Clear thread</span>
              </button>
            </div>

            <div className="lra-panel-scroll">
              <AssistantTranscript
                messages={messages}
                starters={starters}
                loading={loading}
                error={error}
                onSelectStarter={handleStarterSelect}
                onRetryLast={askQuestion}
              />
            </div>

            <form className="lra-composer-form" onSubmit={handleSubmit}>
              <label htmlFor="lra-main-input" className="lra-sr-only">
                Ask a legal information question
              </label>
              <textarea
                id="lra-main-input"
                className="lra-composer-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question about constitutional provisions or your legal situation..."
                maxLength={1200}
                disabled={loading}
              />
              <div className="lra-composer-footer">
                <span className="lra-composer-hint">
                  Enter to send &middot; Shift+Enter for new line
                </span>
                <button
                  type="submit"
                  className="btn fx-97 is-solid"
                  disabled={loading || input.trim().length < 2}
                >
                  <span className="btn-label">
                    {loading && <StairsLoader size="xs" decorative />}
                    <span>{loading ? 'Searching...' : 'Ask Assistant'}</span>
                    {!loading && <Send size={15} aria-hidden="true" />}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {docModal && (
        <div
          className="lra-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={docModal.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDocModal(null);
          }}
        >
          <div className="lra-modal-sheet">
            <div className="lra-modal-head">
              <div>
                <h2 className="lra-modal-title">{docModal.title}</h2>
                <p className="lra-modal-sub">Official Reference Document · LegalReach Legal Guide</p>
              </div>
              <button
                type="button"
                className="lra-modal-close"
                onClick={() => setDocModal(null)}
                aria-label="Close document viewer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="lra-modal-body">
              {docModal.loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '44px 16px' }}>
                  <StairsLoader
                    size="lg"
                    direction="column"
                    color="#8c1d1e"
                    label="Loading source document..."
                  />
                </div>
              ) : docModal.error ? (
                <p className="lra-modal-error">{docModal.error}</p>
              ) : (
                <pre className="lra-modal-pre">{docModal.content}</pre>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default AssistantPage;
