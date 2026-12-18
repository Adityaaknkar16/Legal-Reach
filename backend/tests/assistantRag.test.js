import { describe, test, expect } from '@jest/globals';
import { getCorpusMetadata, retrieveKnowledgeChunks } from '../rag/retriever.js';
import { getIndexedDocumentContent } from '../rag/documentLoader.js';
import { LEGAL_DISCLAIMER, queryLegalAssistant } from '../rag/ragService.js';

describe('LegalReach RAG retriever, Constitution document loader, and assistant service', () => {
  test('loads Constitution of India document chunks and blocks path traversal slugs', () => {
    const meta = getCorpusMetadata();
    expect(meta.topics).toContain('Constitutional Law');
    expect(meta.documents.some((d) => d.slug === 'constitution-of-india')).toBe(true);

    const doc = getIndexedDocumentContent('constitution-of-india');
    expect(doc).toBeTruthy();
    expect(doc.content).toContain('WE, THE PEOPLE OF INDIA');

    expect(getIndexedDocumentContent('../.env')).toBeNull();
  });

  test('retrieves exact Article 21 and Writ Article 32 passages from Constitution document', () => {
    const art21 = retrieveKnowledgeChunks('What rights are protected under Article 21 of the Constitution?');
    expect(art21.chunks.length).toBeGreaterThan(0);
    expect(art21.chunks[0].title).toMatch(/Articles?\s+21/i);
    expect(art21.chunks[0].sourceDocument).toMatch(/Constitution of India/i);

    const writs = retrieveKnowledgeChunks('Explain habeas corpus and mandamus writs under Article 32');
    expect(writs.chunks.length).toBeGreaterThan(0);
    expect(writs.chunks[0].title).toMatch(/Article 32/i);

    const sched = retrieveKnowledgeChunks('What languages are in the Eighth Schedule?');
    expect(sched.chunks.length).toBeGreaterThan(0);
    expect(sched.chunks[0].title).toMatch(/Schedules 1 to 12/i);
  });

  test('retrieves cheque bounce Sec. 138 reference for dishonoured cheque queries', () => {
    const { chunks, suggestedSpecializations } = retrieveKnowledgeChunks(
      'My cheque bounced due to insufficient funds, what is the Section 138 notice deadline?'
    );
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].id).toBe('crim-cheque-bounce-02');
    expect(suggestedSpecializations).toContain('Criminal Defense');
  });

  test('retrieves RERA passage and respects topic filter', () => {
    const { chunks } = retrieveKnowledgeChunks('builder delayed flat possession', {
      category: 'Property Law'
    });
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].id).toBe('prop-rera-delay-01');
    expect(chunks[0].topic).toBe('Property Law');
    expect(chunks[0].title).toMatch(/RERA/i);
    expect(chunks[0].citation).toMatch(/Real Estate.*2016/i);
  });

  test('queryLegalAssistant synthesizes Constitution answer cleanly in local-rag mode', async () => {
    const origGemini = process.env.GEMINI_API_KEY;
    const origOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const result = await queryLegalAssistant({
        question: 'What does Article 22 say about arrest and Magistrate production within 24 hours?'
      });
      expect(result.mode).toBe('local-rag');
      expect(result.answer).toMatch(/Article 22/i);
      expect(result.citations.length).toBeGreaterThan(0);
      expect(result.citations[0].sourceDocument).toMatch(/Constitution of India/i);
      expect(result.disclaimer).toBe(LEGAL_DISCLAIMER);
    } finally {
      if (origGemini !== undefined) process.env.GEMINI_API_KEY = origGemini;
      if (origOpenAi !== undefined) process.env.OPENAI_API_KEY = origOpenAi;
    }
  });
});
