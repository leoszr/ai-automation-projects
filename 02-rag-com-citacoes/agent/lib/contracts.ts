import { createHash } from "node:crypto";

export type SourceKind = "internal" | "external";
export type ClaimKind = "supported" | "inference" | "limitation";

export interface Document {
  documentId: string; tenantId: string; authorizationScope: string;
  version: number; title: string; content: string; sourceUrl: string;
  updatedAt: string;
}
export interface Chunk {
  documentId: string; chunkId: string; tenantId: string; authorizationScope: string;
  content: string; version: number; sourceUrl: string; title: string;
  start: number; end: number; contentHash: string; embeddingVersion: string;
}
export interface RetrievedChunk extends Chunk { score: number; sourceKind: SourceKind; }
export interface Evidence extends RetrievedChunk { evidenceId: string; subquestion: string; }
export interface Citation { citationId: string; evidenceId: string; sourceUrl: string; title: string; excerpt: string; location: string; sourceKind: SourceKind; }
export interface Claim { claimId: string; text: string; kind: ClaimKind; citationIds: string[]; }
export interface Answer { text: string; claims: Claim[]; citations: Citation[]; confidence: Confidence; limitations: string[]; }
export interface Confidence { relevance: number; coverage: number; fidelity: number; score: number; accepted: boolean; reasons: string[]; }
export interface AccessContext { tenantId: string; authorizationScopes: string[]; }

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const stableId = (...parts: string[]) => hash(parts.join("\0")).slice(0, 20);
