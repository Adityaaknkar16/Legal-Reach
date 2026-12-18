import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOCUMENTS_DIR = path.join(__dirname, 'documents');

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Parse a structured Markdown legal document into article/section RAG chunks.
 */
export function parseMarkdownDocument(rawText, { filename, slug }) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  let docTitle = filename.replace(/\.(md|txt)$/i, '');
  let docTopic = 'Constitutional Law';
  let currentSection = '';

  let i = 0;

  // Read document header metadata before the first ## section
  for (; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith('# ') && !line.startsWith('## ')) {
      docTitle = line.slice(2).trim().split('—')[0].trim();
      continue;
    }
    if (line.startsWith('## ')) {
      break;
    }
    const topicMatch = line.match(/^Topic:\s*(.+)$/i);
    if (topicMatch) {
      docTopic = topicMatch[1].trim();
      continue;
    }
  }

  const chunks = [];
  let activeChunk = null;

  const finalizeChunk = () => {
    if (!activeChunk) return;
    const bodyLines = activeChunk.rawBody;
    const summaryParts = [];
    const bullets = [];
    let part = activeChunk.part || currentSection || '';
    let citation = activeChunk.citation || `${docTitle} (${part || 'Reference Document'})`;
    let practiceArea = activeChunk.practiceArea || 'Civil Litigation';
    let keywords = activeChunk.keywords || [];

    for (const rawLine of bodyLines) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed === '---') continue;

      const partMatch = trimmed.match(/^Part:\s*(.+)$/i);
      if (partMatch) {
        part = partMatch[1].trim();
        continue;
      }
      const citMatch = trimmed.match(/^Citation:\s*(.+)$/i);
      if (citMatch) {
        citation = citMatch[1].trim();
        continue;
      }
      const areaMatch = trimmed.match(/^Practice Area:\s*(.+)$/i);
      if (areaMatch) {
        practiceArea = areaMatch[1].trim();
        continue;
      }
      const kwMatch = trimmed.match(/^Keywords:\s*(.+)$/i);
      if (kwMatch) {
        keywords = kwMatch[1]
          .split(',')
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean);
        continue;
      }
      if (/^(Exact Text|Provisions|Key Orientation|Overview of All 12 Schedules|Key Milestones):$/i.test(trimmed)) {
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        bullets.push(trimmed.replace(/^([-*•]|\d+\.)\s+/, ''));
      } else {
        summaryParts.push(trimmed.replace(/^>\s?/, ''));
      }
    }

    const combinedSummary = summaryParts.join(' ').trim() || bullets.slice(0, 2).join(' ');
    const remainingGuidance = summaryParts.length > 0 ? bullets : bullets.slice(2);

    if (combinedSummary || remainingGuidance.length > 0) {
      chunks.push({
        id: `${slug}-${slugify(activeChunk.title).slice(0, 48)}`,
        topic: docTopic,
        part,
        sourceDocument: docTitle,
        sourceSlug: slug,
        title: activeChunk.title,
        citation,
        findLawyersSpecialization: practiceArea,
        keywords,
        summary: combinedSummary,
        guidancePoints: remainingGuidance
      });
    }
    activeChunk = null;
  };

  for (; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith('## ') && !line.startsWith('### ')) {
      finalizeChunk();
      currentSection = line.slice(3).trim();
      continue;
    }
    if (line.startsWith('### ')) {
      finalizeChunk();
      activeChunk = {
        title: line.slice(4).trim(),
        part: currentSection,
        rawBody: []
      };
      continue;
    }
    if (activeChunk) {
      activeChunk.rawBody.push(line);
    }
  }
  finalizeChunk();

  return { docTitle, docTopic, chunks };
}

/**
 * Load all .md and .txt reference documents from backend/rag/documents/.
 */
export function loadRagDocuments() {
  if (!fs.existsSync(DOCUMENTS_DIR)) {
    return { documents: [], chunks: [] };
  }

  const files = fs
    .readdirSync(DOCUMENTS_DIR)
    .filter((f) => /\.(md|txt)$/i.test(f))
    .sort();

  const documents = [];
  const allChunks = [];

  for (const filename of files) {
    const fullPath = path.join(DOCUMENTS_DIR, filename);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;

    const slug = filename.replace(/\.(md|txt)$/i, '').toLowerCase();
    const raw = fs.readFileSync(fullPath, 'utf8');
    const parsed = parseMarkdownDocument(raw, { filename, slug });

    documents.push({
      slug,
      filename,
      title: parsed.docTitle,
      topic: parsed.docTopic,
      chunkCount: parsed.chunks.length
    });
    allChunks.push(...parsed.chunks);
  }

  return { documents, chunks: allChunks };
}

/**
 * Safely read an indexed document by exact slug (no directory traversal allowed).
 */
export function getIndexedDocumentContent(slug) {
  const safeSlug = String(slug || '').trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(safeSlug)) return null;

  const { documents } = loadRagDocuments();
  const match = documents.find((d) => d.slug === safeSlug);
  if (!match) return null;

  const fullPath = path.join(DOCUMENTS_DIR, match.filename);
  if (!fs.existsSync(fullPath)) return null;

  return {
    ...match,
    content: fs.readFileSync(fullPath, 'utf8')
  };
}
