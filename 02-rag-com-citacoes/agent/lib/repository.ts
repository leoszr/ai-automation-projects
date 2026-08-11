import type { AccessContext, Chunk, Document, RetrievedChunk } from "./contracts";

export interface VectorRepository {
  upsert(chunks: Chunk[]): void;
  removeDocument(documentId: string, tenantId: string, keepChunkIds?: ReadonlySet<string>): void;
  search(query: string, access: AccessContext, limit: number): RetrievedChunk[];
  getChunk(chunkId: string, access: AccessContext): Chunk | undefined;
  count(): number;
}

const terms = (s: string) => new Set(s.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]{2,}/g) ?? []);
const score = (query: string, content: string) => {
  const q = terms(query), c = terms(content); if (!q.size) return 0;
  let hits = 0; for (const t of q) if (c.has(t)) hits++;
  return hits / q.size;
};

/** Backend substituível: índice lexical determinístico para desenvolvimento e evals. */
export class InMemoryVectorRepository implements VectorRepository {
  private readonly chunks = new Map<string, Chunk>();
  upsert(chunks: Chunk[]) { for (const chunk of chunks) this.chunks.set(chunk.chunkId, chunk); }
  removeDocument(documentId: string, tenantId: string, keepChunkIds = new Set<string>()) { for (const [id, c] of this.chunks) if (c.documentId === documentId && c.tenantId === tenantId && !keepChunkIds.has(id)) this.chunks.delete(id); }
  search(query: string, access: AccessContext, limit: number): RetrievedChunk[] {
    return [...this.chunks.values()].filter(c => c.tenantId === access.tenantId && access.authorizationScopes.includes(c.authorizationScope))
      .map(c => ({ ...c, score: score(query, c.content), sourceKind: "internal" as const }))
      .sort((a, b) => b.score - a.score || a.documentId.localeCompare(b.documentId) || a.chunkId.localeCompare(b.chunkId)).slice(0, limit);
  }
  getChunk(chunkId: string, access: AccessContext) { const c = this.chunks.get(chunkId); return c && c.tenantId === access.tenantId && access.authorizationScopes.includes(c.authorizationScope) ? c : undefined; }
  count() { return this.chunks.size; }
}

export type DocumentStore = { get(documentId: string): Document | undefined; put(document: Document): void; delete(documentId: string): void };
export class InMemoryDocumentStore implements DocumentStore { private docs = new Map<string, Document>(); get(id: string) { return this.docs.get(id); } put(d: Document) { this.docs.set(d.documentId, d); } delete(id: string) { this.docs.delete(id); } }
