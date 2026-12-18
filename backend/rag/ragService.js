import { fetchMatchedVerifiedAdvocates, retrieveKnowledgeChunks } from './retriever.js';

export const LEGAL_DISCLAIMER =
  'LegalReach connects you with Bar-verified advocates; it does not provide legal advice itself. General information below is for orientation only.';

const PROVIDER_TIMEOUT_MS = 12000;

function buildContextPrompt(chunks, question) {
  const formattedSources = chunks
    .map((chunk, index) => {
      const docTag = chunk.sourceDocument
        ? `${chunk.sourceDocument}${chunk.part ? ` · ${chunk.part}` : ''}`
        : chunk.topic;
      const points = chunk.guidancePoints.map((p) => `- ${p}`).join('\n');
      return `[${index + 1}] ${chunk.title} (${docTag})\nCitation: ${chunk.citation}\nSummary: ${chunk.summary}\nKey Provisions / Steps:\n${points}`;
    })
    .join('\n\n');

  return `Reference passages retrieved from the LegalReach knowledge base (including the Constitution of India):\n\n${formattedSources}\n\nUser question: ${question}`;
}

const SYSTEM_INSTRUCTION = [
  'You are LegalReach Assistant, an Indian legal information navigator.',
  'Answer clearly in 2 to 4 concise paragraphs or short bullet points using active voice.',
  'Ground your answer ONLY in the retrieved reference passages supplied in the prompt and cite passages inline using [1], [2], etc.',
  'If the retrieved passages do not cover a specific issue, state plainly what is covered and suggest consulting a verified advocate on LegalReach.',
  'Never invent case citations, fees, lawyer guarantees, or court outcomes. Never provide individualized legal advice.',
  'Avoid marketing clichés (do not use: seamless, cutting-edge, unlock, elevate, game-changer, revolutionize, empower).'
].join(' ');

function extractGeminiInteractionText(data) {
  if (!data) return '';
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data.steps) ? data.steps : Array.isArray(data.outputs) ? data.outputs : [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (step?.type && step.type !== 'model_output' && step.type !== 'text') continue;
    if (typeof step?.text === 'string' && step.text.trim()) return step.text.trim();
    if (Array.isArray(step?.content)) {
      const joined = step.content
        .filter((part) => part?.text)
        .map((part) => part.text)
        .join('\n')
        .trim();
      if (joined) return joined;
    }
  }
  return '';
}

async function synthesizeWithGemini(chunks, history, question) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  const historyLines = Array.isArray(history)
    ? history
        .slice(-4)
        .map((turn) => `${turn.role === 'assistant' ? 'Assistant' : 'User'}: ${String(turn.text || '').trim()}`)
        .join('\n')
    : '';

  const userPrompt = historyLines
    ? `Recent conversation:\n${historyLines}\n\n${buildContextPrompt(chunks, question)}`
    : buildContextPrompt(chunks, question);

  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': '2026-05-20'
      },
      body: JSON.stringify({
        model,
        system_instruction: SYSTEM_INSTRUCTION,
        input: userPrompt,
        store: false
      })
    });

    if (!response.ok) return null;
    const data = await response.json();
    const text = extractGeminiInteractionText(data);
    return text ? { answer: text, mode: 'gemini-rag' } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeWithOpenAI(chunks, history, question) {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);

  const messages = [{ role: 'system', content: SYSTEM_INSTRUCTION }];
  if (Array.isArray(history)) {
    history.slice(-4).forEach((turn) => {
      if (turn?.text) {
        messages.push({
          role: turn.role === 'assistant' ? 'assistant' : 'user',
          content: String(turn.text).slice(0, 800)
        });
      }
    });
  }
  messages.push({ role: 'user', content: buildContextPrompt(chunks, question) });

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 550,
        temperature: 0.2
      })
    });

    if (!response.ok) return null;
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content?.trim() || '';
    return text ? { answer: text, mode: 'openai-rag' } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function synthesizeLocalRag(chunks, suggestedSpecializations) {
  if (!chunks || chunks.length === 0) {
    return [
      'No exact match appeared in our Constitution of India & general legal reference index for that query.',
      '',
      'Try asking about an Article or Part (such as Preamble, Article 14, Article 19, Article 21, Article 32 writs, DPSPs, Fundamental Duties, Emergency Articles 352–360, or Schedules), or legal issues like RERA, Section 138 cheque bounce, unpaid salary, or UPI cyber fraud.'
    ].join('\n');
  }

  const lead = chunks[0];
  const headerContext = lead.sourceDocument
    ? `${lead.sourceDocument}${lead.part ? ` · ${lead.part}` : ''}`
    : lead.topic;
  const lines = [`**${lead.title} [1]**`, `Source: ${headerContext}`, ''];

  if (lead.summary) {
    lines.push(lead.summary, '');
  }

  if (lead.guidancePoints.length > 0) {
    lines.push(lead.sourceDocument ? 'Constitutional Provisions & Orientation:' : 'Key preparation steps:');
    lead.guidancePoints.forEach((point) => {
      lines.push(`• ${point}`);
    });
  }

  if (chunks.length > 1) {
    const relatedTitles = chunks
      .slice(1)
      .map((c, idx) => `${c.title} [${idx + 2}]`)
      .join('; ');
    lines.push('', `Related references: ${relatedTitles}.`);
  }

  if (suggestedSpecializations.length > 0) {
    lines.push(
      '',
      `Related practice area: **${suggestedSpecializations[0]}** — you can review Bar-verified advocates and book a chat, voice, or video consultation.`
    );
  }

  return lines.join('\n');
}

export async function queryLegalAssistant({ question, category = '', history = [] }) {
  const { chunks, suggestedSpecializations } = retrieveKnowledgeChunks(question, {
    topK: 3,
    category
  });

  const matchedAdvocates = await fetchMatchedVerifiedAdvocates(suggestedSpecializations);

  let synthesized = null;
  if (chunks.length > 0) {
    synthesized = await synthesizeWithGemini(chunks, history, question);
    if (!synthesized) {
      synthesized = await synthesizeWithOpenAI(chunks, history, question);
    }
  }

  const answer = synthesized?.answer || synthesizeLocalRag(chunks, suggestedSpecializations);
  const mode = synthesized?.mode || 'local-rag';

  const citations = chunks.map((chunk, idx) => ({
    index: idx + 1,
    id: chunk.id,
    title: chunk.title,
    topic: chunk.topic,
    part: chunk.part || '',
    sourceDocument: chunk.sourceDocument || '',
    citation: chunk.citation,
    excerpt: chunk.summary,
    confidence: chunk.confidence ?? 0.85,
    findLawyersUrl: chunk.findLawyersSpecialization
      ? `/find-lawyers?specialization=${encodeURIComponent(chunk.findLawyersSpecialization)}`
      : '/find-lawyers'
  }));

  return {
    answer,
    mode,
    citations,
    suggestedSpecializations,
    matchedAdvocates,
    disclaimer: LEGAL_DISCLAIMER
  };
}
