import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../../config/env';

const SESSION_STORAGE_KEY = 'lr_rag_assistant_history_v1';

const FALLBACK_TOPICS = [
  'Constitutional Law',
  'Criminal Defense',
  'Family Law',
  'Property Law',
  'Corporate Law',
  'Labor & Employment Law',
  'Cyber Law',
  'Consumer Law',
  'Intellectual Property',
  'Civil Litigation',
  'LegalReach Platform'
];

const FALLBACK_STARTERS = [
  {
    topic: 'Constitutional Law',
    label: 'Article 21: Life, liberty & privacy',
    question: 'What protections are guaranteed under Article 21 and Article 21A of the Constitution of India?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Writs under Article 32 & Article 226',
    question: 'What are the five constitutional writs under Article 32 and how does Article 226 differ?'
  },
  {
    topic: 'Property Law',
    label: 'Delayed flat possession under RERA',
    question: 'My builder delayed flat possession by two years. What documents and remedies apply under RERA?'
  },
  {
    topic: 'Criminal Defense',
    label: 'Cheque bounce Sec. 138 deadlines',
    question: 'A cheque bounced for insufficient funds. What are the Section 138 notice deadlines?'
  }
];

const FALLBACK_DOCUMENTS = [
  {
    slug: 'constitution-of-india',
    title: 'The Constitution of India',
    topic: 'Constitutional Law',
    chunkCount: 24
  }
];

function readStoredMessages() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function saveStoredMessages(list) {
  try {
    if (!list || list.length === 0) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(list.slice(-30)));
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Shared React hook powering both the full /assistant page and the floating launcher drawer.
 * Keeps conversation history synced via sessionStorage across navigation.
 */
export function useLegalAssistant() {
  const [messages, setMessages] = useState(() => readStoredMessages());
  const [selectedTopic, setSelectedTopic] = useState('');
  const [topics, setTopics] = useState(FALLBACK_TOPICS);
  const [starters, setStarters] = useState(FALLBACK_STARTERS);
  const [documents, setDocuments] = useState(FALLBACK_DOCUMENTS);
  const [providerMode, setProviderMode] = useState('local-rag');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    axios
      .get(`${API_URL}/api/assistant/topics`, { timeout: 15000 })
      .then((res) => {
        if (!active || !res.data) return;
        if (Array.isArray(res.data.topics) && res.data.topics.length > 0) {
          setTopics(res.data.topics);
        }
        if (Array.isArray(res.data.starters) && res.data.starters.length > 0) {
          setStarters(res.data.starters);
        }
        if (Array.isArray(res.data.documents) && res.data.documents.length > 0) {
          setDocuments(res.data.documents);
        }
        if (res.data.mode) {
          setProviderMode(res.data.mode);
        }
      })
      .catch(() => {
        // Keep curated fallback topics & starters cleanly when server is sleeping
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onSync = () => {
      setMessages(readStoredMessages());
    };
    window.addEventListener('lr:assistant-sync', onSync);
    return () => window.removeEventListener('lr:assistant-sync', onSync);
  }, []);

  const commitMessages = useCallback((nextList) => {
    setMessages(nextList);
    saveStoredMessages(nextList);
    window.dispatchEvent(new CustomEvent('lr:assistant-sync'));
  }, []);

  const askQuestion = useCallback(
    async (rawQuestion, topicOverride = null) => {
      const question = String(rawQuestion || '').trim();
      if (question.length < 2 || loading) return null;

      const activeCategory = topicOverride !== null ? topicOverride : selectedTopic;
      const userMsg = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: question,
        topic: activeCategory || '',
        createdAt: new Date().toISOString()
      };

      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: String(m.text || '').slice(0, 1400)
      }));

      const nextWithUser = [...messages, userMsg];
      commitMessages(nextWithUser);
      setLoading(true);
      setError('');

      try {
        const res = await axios.post(
          `${API_URL}/api/assistant/query`,
          {
            question,
            category: activeCategory,
            history: historyPayload
          },
          { timeout: 45000 }
        );

        const data = res.data || {};
        if (data.mode) setProviderMode(data.mode);

        const botMsg = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: data.answer || 'No matching reference found.',
          citations: Array.isArray(data.citations) ? data.citations : [],
          suggestedSpecializations: Array.isArray(data.suggestedSpecializations)
            ? data.suggestedSpecializations
            : [],
          matchedAdvocates: Array.isArray(data.matchedAdvocates) ? data.matchedAdvocates : [],
          mode: data.mode || 'local-rag',
          disclaimer: data.disclaimer || '',
          createdAt: new Date().toISOString()
        };

        commitMessages([...nextWithUser, botMsg]);
        return botMsg;
      } catch (err) {
        const msg =
          err.response?.data?.message ||
          (err.code === 'ECONNABORTED'
            ? 'Assistant request timed out while waking the server. Please retry.'
            : 'Unable to reach the LegalReach assistant service right now.');
        setError(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [commitMessages, loading, messages, selectedTopic]
  );

  const clearConversation = useCallback(() => {
    setError('');
    commitMessages([]);
  }, [commitMessages]);

  const fetchSourceDocument = useCallback(async (slug) => {
    const res = await axios.get(`${API_URL}/api/assistant/documents/${encodeURIComponent(slug)}`, {
      timeout: 30000
    });
    return res.data;
  }, []);

  return {
    messages,
    topics,
    starters,
    documents,
    selectedTopic,
    setSelectedTopic,
    providerMode,
    loading,
    error,
    setError,
    askQuestion,
    clearConversation,
    fetchSourceDocument
  };
}
