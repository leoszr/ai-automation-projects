import { idempotencyKey, type TransactionalIdempotencyStore } from "./idempotency.js";
import type { Decision, ExecutionRecord } from "./types.js";
import { randomUUID } from "node:crypto";
export type ActionHandler = (args: unknown, signal: AbortSignal) => Promise<unknown>;
export type ExecutionCatalog = Record<string, { execute: ActionHandler; sensitive?: boolean }>;
export async function executeDecision(sessionId: string, decision: Decision, catalog: ExecutionCatalog, ledger: TransactionalIdempotencyStore<ExecutionRecord>, options: { timeoutMs: number; approved?: boolean; signal?: AbortSignal; allowVolatileForTests?: boolean }): Promise<ExecutionRecord> {
  if (options.signal?.aborted) throw new Error("cancelled_before_execution");
  if (!decision.action) return { decisionId: decision.id, idempotencyKey: idempotencyKey(sessionId, decision.id, "none"), status: "skipped", startedAt: new Date().toISOString(), durationMs: 0, input: {} };
  const key = idempotencyKey(sessionId, decision.id, decision.action), previous = ledger.get(key); if (previous) { if (previous.status === "claimed") throw new Error(previous.leaseExpiresAt && previous.leaseExpiresAt < Date.now() ? "EFFECT_STATUS_UNCERTAIN_REQUIRES_RECONCILIATION" : "EXECUTION_IN_PROGRESS"); return previous; }
  return executeClaimed(sessionId, decision, catalog, ledger, options, key)
}
async function executeClaimed(sessionId: string, decision: Decision, catalog: ExecutionCatalog, ledger: TransactionalIdempotencyStore<ExecutionRecord>, options: { timeoutMs: number; approved?: boolean; signal?: AbortSignal; allowVolatileForTests?: boolean }, key: string): Promise<ExecutionRecord> {
  if (!decision.action) return { decisionId: decision.id, idempotencyKey: key, status: "skipped", startedAt: new Date().toISOString(), durationMs: 0, input: {} };
  const recheck = ledger.get(key); if (recheck) { if (recheck.status === "claimed") throw new Error("execution_in_progress"); return recheck; }
  const action = catalog[decision.action]; if (!action) throw new Error(`Ação não autorizada: ${decision.action}`); if (action.sensitive && !options.approved) throw new Error("Aprovação humana necessária");
  const started = Date.now(), controller = new AbortController(), relay = () => controller.abort(); options.signal?.addEventListener("abort", relay, { once: true });
  const token = randomUUID(); let record: ExecutionRecord; const claimed: ExecutionRecord = { decisionId: decision.id, idempotencyKey: key, claimToken: token, claimedAt: Date.now(), leaseExpiresAt: Date.now() + options.timeoutMs, status: "claimed", startedAt: new Date(started).toISOString(), durationMs: 0, input: sanitize(decision.arguments) }; if (!ledger.claim(key, claimed, token)) { const existing = ledger.get(key)!; throw new Error(existing.status === "claimed" && existing.leaseExpiresAt && existing.leaseExpiresAt < Date.now() ? "EFFECT_STATUS_UNCERTAIN_REQUIRES_RECONCILIATION" : "EXECUTION_IN_PROGRESS"); }
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined; let cancelHandler: (() => void) | undefined;
  try { const timeout = new Promise<never>((_, reject) => { timeoutHandle = setTimeout(() => { controller.abort(); reject(new Error("timeout")); }, options.timeoutMs); }); const cancelled = new Promise<never>((_, reject) => { cancelHandler = () => { controller.abort(); reject(new Error("cancelled")); }; options.signal?.addEventListener("abort", cancelHandler, { once: true }); }); const output = await Promise.race([action.execute(decision.arguments, controller.signal), timeout, cancelled]); record = { ...claimed, status: "succeeded", durationMs: Date.now() - started, output: JSON.parse(JSON.stringify(output)) }; }
  catch (error) { const aborted = controller.signal.aborted; record = { ...claimed, status: "failed", durationMs: Date.now() - started, input: claimed.input, error: { kind: aborted ? "timeout_or_cancelled" : "tool_error", message: error instanceof Error ? error.message : String(error) } }; }
  finally { if (timeoutHandle) clearTimeout(timeoutHandle); if (cancelHandler) options.signal?.removeEventListener("abort", cancelHandler); options.signal?.removeEventListener("abort", relay); }
  ledger.commit(key, record, token); return record;
}
function sanitize(value: unknown): unknown { if (typeof value === "string") return value.length > 500 ? `${value.slice(0, 500)}…` : value; if (Array.isArray(value)) return value.map(sanitize); if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [/(token|secret|password|key)/i.test(k) ? k : k, /(token|secret|password|key)/i.test(k) ? "[REDACTED]" : sanitize(v)])); return value; }
