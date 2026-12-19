import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { getIndexedDocumentContent } from '../rag/documentLoader.js';
import { getCorpusMetadata } from '../rag/retriever.js';
import { LEGAL_DISCLAIMER, queryLegalAssistant } from '../rag/ragService.js';

const router = express.Router();

const assistantLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    message: 'Too many assistant queries. Please wait a few minutes before asking again.'
  }
});

const querySchema = z.object({
  question: z
    .string({ required_error: 'Please enter a question.' })
    .trim()
    .min(2, 'Please write at least 2 characters so I can search legal references.')
    .max(1200, 'Please keep your question under 1200 characters.'),
  category: z.string().trim().max(80).optional().default(''),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1500)
      })
    )
    .max(8)
    .optional()
    .default([])
});

const STARTER_PROMPTS = [
  {
    topic: 'Constitutional Law',
    label: 'Article 21: Fundamental rights',
    question: 'What are my fundamental rights under Article 21?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Article 32: Constitutional remedies',
    question: 'How does the right to constitutional remedies (Article 32) work?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Protection against unlawful arrest',
    question: 'What protections exist against unlawful arrest or detention?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Fundamental rights vs. DPSP',
    question: 'Explain the difference between fundamental rights and directive principles.'
  }
];

function getActiveProviderMode() {
  if ((process.env.GEMINI_API_KEY || '').trim()) return 'gemini-hybrid';
  if ((process.env.OPENAI_API_KEY || '').trim()) return 'openai-hybrid';
  return 'local-rag';
}

router.get('/topics', (_req, res) => {
  const { topics, documents, totalChunks } = getCorpusMetadata();
  res.json({
    topics,
    documents,
    totalChunks,
    starters: STARTER_PROMPTS,
    mode: getActiveProviderMode(),
    disclaimer: LEGAL_DISCLAIMER
  });
});

router.get('/documents/:slug', (req, res) => {
  const doc = getIndexedDocumentContent(req.params.slug);
  if (!doc) {
    return res.status(404).json({ message: 'Reference document not found.' });
  }
  return res.json(doc);
});

router.post('/query', assistantLimiter, async (req, res) => {
  const parsed = querySchema.safeParse(req.body || {});
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid assistant request.';
    return res.status(400).json({ message: firstIssue });
  }

  try {
    const result = await queryLegalAssistant(parsed.data);
    return res.json(result);
  } catch (err) {
    console.error('Assistant query error:', err.message);
    return res.status(500).json({ message: 'Unable to retrieve legal references right now.' });
  }
});

export default router;
