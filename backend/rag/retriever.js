import mongoose from 'mongoose';
import User from '../models/user.js';
import { LEGAL_KNOWLEDGE_BASE } from './legalKnowledgeBase.js';
import { loadRagDocuments } from './documentLoader.js';
import { evaluateLegalScope } from './scopeGuard.js';

const { documents: INDEXED_DOCUMENTS, chunks: DOCUMENT_CHUNKS } = loadRagDocuments();
const ALL_KNOWLEDGE_CHUNKS = [...LEGAL_KNOWLEDGE_BASE, ...DOCUMENT_CHUNKS];

export function getCorpusMetadata() {
  const topics = Array.from(
    new Set([
      ...DOCUMENT_CHUNKS.map((entry) => entry.topic),
      ...LEGAL_KNOWLEDGE_BASE.map((entry) => entry.topic)
    ])
  );
  return {
    topics,
    documents: INDEXED_DOCUMENTS,
    totalChunks: ALL_KNOWLEDGE_CHUNKS.length
  };
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should', 'can',
  'could', 'may', 'might', 'i', 'me', 'my', 'we', 'our', 'you', 'your', 'they',
  'them', 'it', 'its', 'this', 'that', 'these', 'those', 'in', 'on', 'at', 'to',
  'for', 'of', 'with', 'from', 'by', 'about', 'as', 'into', 'what', 'which',
  'who', 'whom', 'how', 'when', 'where', 'why', 'or', 'and', 'but', 'if', 'not',
  'no', 'please', 'help', 'tell', 'need', 'want', 'under', 'over', 'above',
  'below', 'between', 'during', 'before', 'after', 'against', 'within', 'without',
  'through', 'best', 'better', 'good', 'top', 'new', 'give', 'make', 'take',
  'show', 'list', 'explain', 'describe', 'compare', 'recommend', 'suggest',
  'using', 'based', 'india', 'indian', 'today'
]);

const SYNONYM_MAP = {
  advocate: 'lawyer',
  attorney: 'lawyer',
  counsel: 'lawyer',
  rental: 'rent',
  tenancy: 'tenant',
  lessee: 'tenant',
  house: 'property',
  flat: 'property',
  apartment: 'property',
  salary: 'wages',
  paycheck: 'salary',
  fired: 'termination',
  sacked: 'termination',
  laid: 'layoff',
  scammed: 'scam',
  fraudulent: 'fraud',
  cheated: 'fraud',
  stolen: 'theft',
  arrested: 'arrest',
  cops: 'police',
  station: 'police',
  check: 'cheque',
  bounced: 'bounce',
  logo: 'trademark',
  brand: 'trademark',
  separation: 'divorce',
  child: 'custody',
  book: 'appointment',
  art: 'article',
  arts: 'article',
  dpsp: 'directive',
  writ: 'writs',
  constitution: 'constitutional',
  ucc: 'uniform'
};

export function tokenize(text) {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = [];
  for (const token of cleaned) {
    expanded.push(token);
    if (SYNONYM_MAP[token]) {
      expanded.push(SYNONYM_MAP[token]);
    }
  }
  return Array.from(new Set(expanded));
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scoreField(text, queryTokens, rawQueryLower, weight) {
  const fieldLower = String(text || '').toLowerCase();
  if (!fieldLower) return 0;

  let score = 0;
  for (const token of queryTokens) {
    const escaped = escapeRegex(token);
    const exactRegex = new RegExp(`\\b${escaped}\\b`);
    if (exactRegex.test(fieldLower)) {
      score += 1.35 * weight;
      continue;
    }
    if (token.length >= 4) {
      const inflectedRegex = new RegExp(`\\b${escaped}(?:s|es|ed|ing)?\\b`);
      if (inflectedRegex.test(fieldLower)) {
        score += 0.9 * weight;
      }
    }
  }

  // Exact multi-word query phrase bonus
  if (rawQueryLower.length >= 6 && fieldLower.includes(rawQueryLower)) {
    score += 3.5 * weight;
  }

  return score;
}

const SCHEDULE_ALIASES = {
  '1': 'first', '1st': 'first', first: 'first',
  '2': 'second', '2nd': 'second', second: 'second',
  '3': 'third', '3rd': 'third', third: 'third',
  '4': 'fourth', '4th': 'fourth', fourth: 'fourth',
  '5': 'fifth', '5th': 'fifth', fifth: 'fifth',
  '6': 'sixth', '6th': 'sixth', sixth: 'sixth',
  '7': 'seventh', '7th': 'seventh', seventh: 'seventh',
  '8': 'eighth', '8th': 'eighth', eighth: 'eighth',
  '9': 'ninth', '9th': 'ninth', ninth: 'ninth',
  '10': 'tenth', '10th': 'tenth', tenth: 'tenth',
  '11': 'eleventh', '11th': 'eleventh', eleventh: 'eleventh',
  '12': 'twelfth', '12th': 'twelfth', twelfth: 'twelfth'
};

function extractExactConstitutionalBoost(rawQueryLower, entry) {
  let boost = 0;
  const titleLower = String(entry.title || '').toLowerCase();
  const citationLower = String(entry.citation || '').toLowerCase();
  const keywordsLower = Array.isArray(entry.keywords) ? entry.keywords.join(' ').toLowerCase() : '';
  const combinedMeta = `${titleLower} | ${citationLower} | ${keywordsLower}`;

  // Match exact Article references like "article 21", "article 21a", "art. 32"
  const articleMatches = [...rawQueryLower.matchAll(/\b(?:article|articles|art\.?)\s*(\d+[a-z]?)\b/g)];
  for (const m of articleMatches) {
    const artCode = m[1];
    const exactBoundary = new RegExp(`\\barticles?\\s+${artCode}(?![0-9a-z])`, 'i');
    if (exactBoundary.test(titleLower)) {
      boost += 24;
    } else if (exactBoundary.test(combinedMeta)) {
      boost += 16;
    }

    // Also match Article numeric ranges like "Articles 25-30" or "Articles 245-263"
    const numericPart = parseInt(artCode, 10);
    if (!Number.isNaN(numericPart)) {
      const rangeMatches = [...`${titleLower} ${citationLower}`.matchAll(/articles?\s+(\d+)\s*[–-]\s*(\d+)/gi)];
      for (const rm of rangeMatches) {
        const start = parseInt(rm[1], 10);
        const end = parseInt(rm[2], 10);
        if (numericPart >= start && numericPart <= end) {
          boost += 14;
        }
      }
    }
  }

  // Match Amendment numbers like "42nd amendment", "101st amendment"
  const amendMatches = [...rawQueryLower.matchAll(/\b(\d+(?:st|nd|rd|th))\s+amendment\b/g)];
  for (const m of amendMatches) {
    const amendRegex = new RegExp(`\\b${m[1]}\\s+amendment\\b`, 'i');
    if (amendRegex.test(combinedMeta)) {
      boost += 16;
    }
  }

  // Match Schedule mentions like "seventh schedule", "8th schedule", "schedule 8"
  const schedMatches = [
    ...rawQueryLower.matchAll(
      /\b(?:(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+(?:st|nd|rd|th)?)\s+schedule|schedule\s+(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+(?:st|nd|rd|th)?))\b/g
    )
  ];
  for (const m of schedMatches) {
    const rawSched = m[1] || m[2] || '';
    const canonical = SCHEDULE_ALIASES[rawSched] || rawSched;
    if (canonical && combinedMeta.includes(`${canonical} schedule`)) {
      boost += 16;
    }
  }

  return boost;
}

/**
 * Retrieve top relevant legal & platform passages using deterministic weighted lexical RAG.
 *
 * @param {string} query
 * @param {{ topK?: number, category?: string }} [options]
 */
export function retrieveKnowledgeChunks(query, { topK = 4, category = '' } = {}) {
  const scope = evaluateLegalScope(query);
  if (!scope.allowed) {
    return {
      chunks: [],
      suggestedSpecializations: []
    };
  }

  const rawQueryLower = String(query || '').trim().toLowerCase();
  const queryTokens = tokenize(rawQueryLower);
  const categoryLower = String(category || '').trim().toLowerCase();

  if (queryTokens.length === 0) {
    return {
      chunks: [],
      suggestedSpecializations: []
    };
  }

  const MIN_LEXICAL_SCORE = 2.2;

  const scored = ALL_KNOWLEDGE_CHUNKS.map((entry) => {
    let lexicalScore = 0;

    lexicalScore += scoreField(entry.topic, queryTokens, rawQueryLower, 2.5);
    lexicalScore += scoreField(entry.title, queryTokens, rawQueryLower, 3.0);
    lexicalScore += scoreField(entry.part || '', queryTokens, rawQueryLower, 2.0);
    lexicalScore += scoreField(entry.citation, queryTokens, rawQueryLower, 1.8);
    lexicalScore += scoreField(entry.keywords.join(' '), queryTokens, rawQueryLower, 2.8);
    lexicalScore += scoreField(entry.summary, queryTokens, rawQueryLower, 1.4);
    lexicalScore += scoreField(entry.guidancePoints.join(' '), queryTokens, rawQueryLower, 1.1);
    const constitutionalBoost = extractExactConstitutionalBoost(rawQueryLower, entry);
    lexicalScore += constitutionalBoost;

    if (constitutionalBoost === 0 && lexicalScore < MIN_LEXICAL_SCORE) {
      return { ...entry, score: 0, lexicalScore };
    }

    const topicBoost = categoryLower && entry.topic.toLowerCase() === categoryLower ? 4.5 : 0;
    return { ...entry, score: lexicalScore + topicBoost, lexicalScore };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const maxScore = scored[0]?.score || 1;
  const normalized = scored.map((item) => ({
    ...item,
    confidence: Number(Math.min(0.99, item.score / Math.max(maxScore, 6)).toFixed(2))
  }));

  const specs = Array.from(
    new Set(normalized.map((c) => c.findLawyersSpecialization).filter(Boolean))
  );

  return {
    chunks: normalized,
    suggestedSpecializations: specs
  };
}

/**
 * Optionally fetch up to 3 public, verified advocates matching the retrieved practice areas.
 * Never returns email, phone, PAN, Aadhaar, or Bar Council registration numbers.
 */
export async function fetchMatchedVerifiedAdvocates(specializations = []) {
  if (!Array.isArray(specializations) || specializations.length === 0) return [];
  if (mongoose.connection.readyState !== 1) return [];

  try {
    const pattern = specializations
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');

    const docs = await User.find({
      role: 'lawyer',
      isVerified: true,
      specialization: { $regex: pattern, $options: 'i' }
    })
      .select('name specialization city experience')
      .limit(3)
      .lean();

    return docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      specialization: d.specialization || 'Advocate',
      city: d.city || 'India',
      experience: d.experience || ''
    }));
  } catch {
    return [];
  }
}
