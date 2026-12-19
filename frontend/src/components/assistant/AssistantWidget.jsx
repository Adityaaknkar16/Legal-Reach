import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Maximize2, RotateCcw, Send, X } from 'lucide-react';
import { useLegalAssistant } from './useLegalAssistant';
import AssistantTranscript from './AssistantTranscript';
import StairsLoader from '../common/StairsLoader';
import BrandCrest from '../common/BrandCrest';
import './AssistantShared.css';
import './AssistantWidget.css';

const HIDDEN_ROUTES = new Set([
  '/assistant',
  '/chatbot',
  '/chat',
  '/voice-call',
  '/voice-Call',
  '/login',
  '/signup',
  '/register',
  '/lawyer-register',
  '/verify-otp',
  '/forgot-password'
]);

const AssistantDrawer = ({ onClose, onExpand }) => {
  const {
    messages,
    topics,
    starters,
    selectedTopic,
    setSelectedTopic,
    loading,
    error,
    askQuestion,
    clearConversation
  } = useLegalAssistant();

  const [input, setInput] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (trimmed.length < 2 || loading) return;
    setInput('');
    await askQuestion(trimmed);
  };

  const handleStarter = async (starter) => {
    if (loading) return;
    setSelectedTopic(starter.topic || '');
    await askQuestion(starter.question, starter.topic || '');
  };

  return (
    <section
      className="lra-widget-drawer"
      role="dialog"
      aria-label="LegalReach Legal Reference Assistant"
    >
      <header className="lra-widget-head">
        <div className="lra-widget-title-wrap">
          <BrandCrest size={32} fallback="scale" />
          <div>
            <h2 className="lra-widget-title">Legal Assistant</h2>
            <p className="lra-widget-sub">Indian legal reference &middot; Not legal advice</p>
          </div>
        </div>

        <div className="lra-widget-actions">
          <button
            type="button"
            className="lra-widget-icon-btn"
            onClick={clearConversation}
            disabled={messages.length === 0 || loading}
            aria-label="Clear assistant conversation"
            title="Clear conversation"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            className="lra-widget-icon-btn"
            onClick={onExpand}
            aria-label="Open full assistant page"
            title="Open full page"
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            className="lra-widget-icon-btn"
            onClick={onClose}
            aria-label="Close legal assistant"
            title="Close (Esc)"
          >
            <X size={15} />
          </button>
        </div>
      </header>

      <div className="lra-widget-topics">
        <label htmlFor="lra-widget-topic-select" className="lra-sr-only">
          Filter topic
        </label>
        <select
          id="lra-widget-topic-select"
          className="lra-widget-select"
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
        >
          <option value="">All Legal Topics</option>
          {topics.map((topic) => (
            <option key={topic} value={topic}>
              {topic}
            </option>
          ))}
        </select>
      </div>

      <div className="lra-widget-body">
        <AssistantTranscript
          messages={messages}
          starters={starters}
          loading={loading}
          error={error}
          onSelectStarter={handleStarter}
          onRetryLast={askQuestion}
          compact
        />
      </div>

      <form className="lra-widget-form" onSubmit={handleSubmit}>
        <label htmlFor="lra-widget-input" className="lra-sr-only">
          Ask a legal question
        </label>
        <input
          id="lra-widget-input"
          type="text"
          className="lra-widget-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about FIR, RERA, Sec. 138, salary, cyber fraud..."
          maxLength={1200}
          disabled={loading}
        />
        <button
          type="submit"
          className="lra-widget-send"
          disabled={loading || input.trim().length < 2}
          aria-label={loading ? 'Searching legal references' : 'Send question'}
        >
          {loading ? <StairsLoader size="xs" decorative /> : <Send size={15} />}
        </button>
      </form>
    </section>
  );
};

const AssistantWidget = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  const handleExpand = () => {
    setOpen(false);
    navigate('/assistant');
  };

  return (
    <div className="lra-widget-root">
      {open && (
        <AssistantDrawer
          onClose={() => setOpen(false)}
          onExpand={handleExpand}
        />
      )}

      <button
        type="button"
        className={`lra-widget-launcher ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Close Legal Assistant' : 'Open Legal Assistant'}
      >
        <BrandCrest size={24} fallback="scale" />
        <span>{open ? 'Close Assistant' : 'Legal Assistant'}</span>
      </button>
    </div>
  );
};

export default AssistantWidget;
