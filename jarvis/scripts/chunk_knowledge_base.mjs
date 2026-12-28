import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const jarvisDir = path.resolve(scriptDir, '..');
const inputPath = path.join(jarvisDir, 'data', 'unified_knowledge_base.txt');
const outputPath = path.join(jarvisDir, 'data', 'jarvis_chunks.jsonl');
const manifestPath = path.join(jarvisDir, 'data', 'jarvis_chunks_manifest.json');
const sourceName = 'unified_knowledge_base.txt';

const raw = fs.readFileSync(inputPath, 'utf8').replace(/\r\n/g, '\n');
const lines = raw.split('\n');
const paragraphs = [];

let section = 'Uncategorized';
let title = 'Overview';
let paragraph = [];
let paragraphStart = 1;

function flushParagraph(endLine) {
  if (paragraph.length === 0) return;

  const text = paragraph.join('\n').trim();
  if (text) {
    paragraphs.push({
      text,
      section,
      title,
      startLine: paragraphStart,
      endLine,
    });
  }

  paragraph = [];
}

for (let index = 0; index < lines.length; index += 1) {
  const line = lines[index];
  const lineNumber = index + 1;
  const sectionMatch = line.match(/^\[SECTION\s+([^\]]+)\]/);
  const conceptMatch = line.match(/^(\d{2})\.\s+(.+)$/);

  if (sectionMatch) {
    flushParagraph(lineNumber - 1);
    section = `[SECTION ${sectionMatch[1]}]`;
    title = section;
  }

  if (conceptMatch && section.includes('SECTION 3')) {
    flushParagraph(lineNumber - 1);
    title = `${conceptMatch[1]}. ${conceptMatch[2].trim()}`;
  }

  if (line.trim() === '') {
    flushParagraph(lineNumber - 1);
    paragraphStart = lineNumber + 1;
  } else {
    if (paragraph.length === 0) paragraphStart = lineNumber;
    paragraph.push(line);
  }
}

flushParagraph(lines.length);

const chunks = paragraphs.map((paragraph) => ({
  id: crypto
    .createHash('sha1')
    .update(`${sourceName}:${paragraph.startLine}:${paragraph.endLine}:${paragraph.text}`)
    .digest('hex')
    .slice(0, 16),
  source: sourceName,
  section: paragraph.section,
  title: paragraph.title,
  start_line: paragraph.startLine,
  end_line: paragraph.endLine,
  text: paragraph.text,
}));

fs.writeFileSync(
  outputPath,
  `${chunks.map((chunk) => JSON.stringify(chunk)).join('\n')}\n`,
);

const manifest = {
  source: sourceName,
  source_sha256: crypto.createHash('sha256').update(raw).digest('hex'),
  chunk_count: chunks.length,
  chunking: 'paragraph_with_section_and_concept_metadata',
  output: 'jarvis_chunks.jsonl',
  note: 'Ingestion-ready chunks. Vector embeddings and index creation require a configured embedding provider.',
};

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Created ${chunks.length} JARVIS RAG chunks at ${outputPath}`);
