import type { ExecutionRecord, Observation, ProgressEvaluation } from "./types.js";
export function evaluateProgress(previous: { observations: Observation[]; executions: ExecutionRecord[] }, current: { observations: Observation[]; executions: ExecutionRecord[] }): ProgressEvaluation {
  const prevEvidence = new Set(previous.observations.flatMap((o) => o.facts)); const newEvidence = current.observations.flatMap((o) => o.facts).filter((f) => !prevEvidence.has(f));
  if (newEvidence.length) return { indicator: "evidence", delta: newEvidence.length, detail: `${newEvidence.length} nova(s) evidência(s)`, equivalentCycle: false };
  const last = current.executions.at(-1), prior = current.executions.slice(0, -1).find((e) => e.idempotencyKey === last?.idempotencyKey);
  if (prior) return { indicator: "no_progress", delta: 0, detail: "Plano equivalente repetido sem ganho", equivalentCycle: true };
  const succeeded = current.executions.filter((e) => e.status === "succeeded").length - previous.executions.filter((e) => e.status === "succeeded").length;
  if (succeeded > 0) return { indicator: "subobjective", delta: succeeded, detail: `${succeeded} subobjetivo(s) executado(s)`, equivalentCycle: false };
  return { indicator: "no_progress", delta: 0, detail: prior ? "Plano equivalente repetido sem ganho" : "Nenhuma evidência verificável nova", equivalentCycle: Boolean(prior) };
}
export function canComplete(progress: ProgressEvaluation[], successEvidence: string[]): boolean { return successEvidence.length > 0 && progress.some((p) => p.delta > 0); }
