import { z } from "zod";

export const stateNames = ["observing", "deciding", "executing", "evaluating", "completed", "blocked", "budget_exhausted"] as const;
export type StateName = (typeof stateNames)[number];
export const terminalStates = new Set<StateName>(["completed", "blocked", "budget_exhausted"]);

export const eventNames = ["observation_recorded", "decision_made", "execution_succeeded", "execution_failed", "progress_evaluated", "complete", "block", "budget_exhausted"] as const;
export type EventName = (typeof eventNames)[number];

export type BudgetLimits = { maxIterations: number; maxWallTimeMs: number; maxTokens: number; maxCost: number };
export type Consumption = { iterations: number; tokens: number; cost: number | null; startedAt: number; lastUpdatedAt: number };
export type BudgetSnapshot = { limits: BudgetLimits; consumption: Consumption };
export type MachineSnapshot = {
  state: StateName; iteration: number; budget: BudgetSnapshot;
  observations: Observation[]; decisions: Decision[]; executions: ExecutionRecord[];
  progress: ProgressEvaluation[]; terminal?: TerminalResult;
};

export type Observation = { id: string; source: "user" | "tool" | "system"; observedAt: string; facts: string[]; hypotheses: string[]; gaps: string[]; untrusted: boolean; originalReference?: string };
export type Decision = { id: string; observationIds: string[]; objective: string; action: string | null; arguments: unknown; expectation: string; risk: string; successCondition: string; rationale: string; disposition?: "continue" | "completed" | "blocked" };
export type ExecutionRecord = { decisionId: string; idempotencyKey: string; claimToken?: string; claimedAt?: number; leaseExpiresAt?: number; status: "claimed" | "succeeded" | "failed" | "skipped"; startedAt: string; durationMs: number; input: unknown; output?: unknown; error?: { kind: string; message: string } };
export type ProgressEvaluation = { indicator: "subobjective" | "evidence" | "uncertainty" | "no_progress"; delta: number; detail: string; equivalentCycle: boolean };
export type TerminalResult = { status: "completed" | "blocked" | "budget_exhausted"; deliverables: Array<{ name: string; status: "completed" | "pending" | "not_attempted"; value?: unknown }>; evidence: string[]; pending: string[]; blockingReason?: string; consumption: Consumption };

export const limitsSchema = z.object({ maxIterations: z.number().int().positive(), maxWallTimeMs: z.number().int().positive(), maxTokens: z.number().int().positive(), maxCost: z.number().nonnegative() });
