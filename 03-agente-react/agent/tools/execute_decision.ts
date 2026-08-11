import { defineTool } from "eve/tools";
import { z } from "zod";
import { machineState, persistMachine, transition } from "../lib/state-machine.js";
import { FileTransactionalIdempotencyStore } from "../lib/idempotency.js";
import { executeDecision } from "../lib/executor.js";
// production tool
export default defineTool({ description: "Executa a decisão persistida corrente; o resultado da transição é produzido pelo executor, nunca pelo modelo.", inputSchema: z.object({ decisionId: z.string(), approved: z.boolean().optional() }), async execute({ decisionId, approved }, ctx) { const snapshot = machineState.get(); const decision = snapshot.decisions.find((d) => d.id === decisionId); if (!decision || snapshot.state !== "executing") throw new Error("Decisão não está pronta para execução"); const store = new FileTransactionalIdempotencyStore(process.env.EVE_IDEMPOTENCY_DIR ?? ".eve/idempotency"); const result = await executeDecision(ctx.session.id, decision, { evaluate_progress: { execute: async (args) => args } }, store, { timeoutMs: 30_000, approved, signal: (ctx as any).abortSignal }); const next = transition(snapshot, result.status === "succeeded" ? "execution_succeeded" : "execution_failed"); next.executions = [...next.executions, result]; persistMachine(next); return result; } });
