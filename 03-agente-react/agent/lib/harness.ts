import { createBudget, checkBudget } from "./budget.js";
import { normalizeObservation } from "./observations.js";
import { transition } from "./state-machine.js";
import { executeDecision } from "./executor.js";
import { IdempotencyLedger } from "./idempotency.js";
import { evaluateProgress } from "./progress.js";
import { makeTerminal } from "./terminal.js";
import type { MachineSnapshot, StateName } from "./types.js";
export async function runTrajectory(kind: "direct" | "tool" | "transient_error" | "permanent_error" | "stagnation" | "budget"): Promise<{ states: StateName[]; terminal: string; effectCalls: number }> {
  let s: MachineSnapshot = { state: "observing", iteration: 0, budget: createBudget(kind === "budget" ? { maxIterations: 1 } : {}), observations: [], decisions: [], executions: [], progress: [] }; const states: StateName[] = [s.state]; let calls = 0;
  const move = (e: any) => { s = transition(s, e); states.push(s.state); };
  const obs = normalizeObservation({ source: "user", content: "goal" }); s.observations = [obs]; move("observation_recorded");
  if (kind === "budget") { s.budget = { ...s.budget, consumption: { ...s.budget.consumption, iterations: 1 } }; if (checkBudget(s.budget).allowed) throw new Error("budget gate regression"); move("budget_exhausted"); const t = makeTerminal("budget_exhausted", s, [], ["budget"], ["required: action"]); return { states, terminal: t.status, effectCalls: calls }; }
  const decision: any = { id: "d", observationIds: [obs.id], objective: "goal", action: kind === "direct" ? null : "fake", arguments: {}, expectation: "evidence", risk: "low", successCondition: "evidence", rationale: "goal" }; s.decisions = [decision]; if (kind === "direct") { move("complete"); const t = makeTerminal("completed", s, [{ name: "answer", status: "completed" }], ["verified"], []); return { states, terminal: t.status, effectCalls: calls }; } move("decision_made");
  const ledger = new IdempotencyLedger<any>(); const result = await executeDecision("h", decision, { fake: { execute: async () => { calls++; if (kind === "transient_error" && calls === 1) throw new Error("transient"); if (kind === "permanent_error") throw new Error("permanent"); return { evidence: true }; } } }, ledger, { timeoutMs: 50, allowVolatileForTests: true }); s.executions = [result]; move(result.status === "succeeded" ? "execution_succeeded" : "execution_failed");
  if (kind === "transient_error") { move("progress_evaluated"); move("observation_recorded"); move("decision_made"); const retry = await executeDecision("h", { ...decision, id: "retry" }, { fake: { execute: async () => { calls++; return { evidence: true }; } } }, new IdempotencyLedger<any>(), { timeoutMs: 50, allowVolatileForTests: true }); s.executions.push(retry); move("execution_succeeded"); }
  if (kind === "permanent_error") { move("block"); const t = makeTerminal("blocked", s, [], [], ["permanent error"]); return { states, terminal: t.status, effectCalls: calls }; }
  if (kind === "stagnation") { const p = evaluateProgress({ observations: s.observations, executions: s.executions }, { observations: s.observations, executions: s.executions }); if (p.indicator !== "no_progress") throw new Error("stagnation regression"); move("block"); const t = makeTerminal("blocked", s, [], [], ["no_progress"]); return { states, terminal: t.status, effectCalls: calls }; }
  move("complete"); const t = makeTerminal("completed", s, [{ name: "answer", status: "completed" }], ["verified"], []); return { states, terminal: t.status, effectCalls: calls };
}
