import type { Chunk, Document } from "./contracts";
import { hash, stableId } from "./contracts";
import type { VectorRepository } from "./repository";

export const EMBEDDING_VERSION = "lexical-v1";
export interface IngestOptions { chunkSize?: number; overlap?: number; }
function normalizeMapped(input: string) { const chars: string[] = [], positions: number[] = []; let pendingSpace = false, newlines = 0; for (let i = 0; i < input.length; i++) { let ch = input[i]!; if (ch === "\r" && input[i + 1] === "\n") i++; if (ch === "\r") ch = "\n"; if (ch === " " || ch === "\t") { pendingSpace = true; continue; } if (ch === "\n") { if (pendingSpace && chars.length) { chars.push(" "); positions.push(Math.max(0, i - 1)); } pendingSpace = false; newlines++; if (newlines > 2) continue; } else { if (pendingSpace && chars.length) { chars.push(" "); positions.push(Math.max(0, i - 1)); } pendingSpace = false; newlines = 0; } chars.push(ch); positions.push(i); } while (chars[0] === " " || chars[0] === "\n") { chars.shift(); positions.shift(); } while (chars.at(-1) === " " || chars.at(-1) === "\n") { chars.pop(); positions.pop(); } return { text: chars.join(""), positions }; }
export function normalize(text: string) { return normalizeMapped(text).text; }
export function chunkDocument(document: Document, options: IngestOptions = {}): Chunk[] {
  const size = options.chunkSize ?? 420, overlap = Math.min(options.overlap ?? 60, size - 1), out: Chunk[] = [];
  const { text, positions } = normalizeMapped(document.content);
  for (let start = 0; start < text.length; ) { const end = Math.min(start + size, text.length); const content = text.slice(start, end); const originalStart = positions[Math.min(start, positions.length - 1)] ?? 0; const originalEnd = (positions[Math.min(end - 1, positions.length - 1)] ?? document.content.length - 1) + 1; out.push({ documentId: document.documentId, chunkId: stableId(document.tenantId, document.documentId, String(originalStart), hash(content)), tenantId: document.tenantId, authorizationScope: document.authorizationScope, content, version: document.version, sourceUrl: document.sourceUrl, title: document.title, start: originalStart, end: originalEnd, contentHash: hash(content), embeddingVersion: EMBEDDING_VERSION }); if (end === text.length) break; start = end - overlap; }
  return out;
}
export function indexDocument(document: Document, repository: VectorRepository, options?: IngestOptions) { const chunks = chunkDocument(document, options); repository.removeDocument(document.documentId, document.tenantId, new Set(chunks.map(c => c.chunkId))); repository.upsert(chunks); return chunks; }
