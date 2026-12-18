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
    label: 'Article 21: Life, liberty & privacy',
    question: 'What protections are guaranteed under Article 21 and Article 21A of the Constitution of India?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Writs under Article 32 & Article 226',
    question: 'What are the five constitutional writs under Article 32 and how does Article 226 differ?'
  },
  {
    topic: 'Constitutional Law',
    label: 'Preamble, 12 Schedules & Article 368',
    question: 'Explain the Preamble, the Seventh Schedule lists, and the Basic Structure limit under Article 368.'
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
  },
  {
    topic: 'Cyber Law',
    label: 'UPI fraud or bank lien freeze',
    question: 'Money was debited in a UPI scam or my account has a cyber lien freeze. What steps come first?'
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
