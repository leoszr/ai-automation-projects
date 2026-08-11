import { z } from "zod";
import type { Decision, Observation } from "./types.js";
export class DecisionValidationError extends Error { readonly code = "INVALID_DECISION"; }
export type AuthorizedAction = { inputSchema: z.ZodType; sensitive?: boolean };
export function validateDecision(input: Decision, observations: Observation[], catalog: Record<string, AuthorizedAction>): Decision {
  if (!input.objective || !input.expectation || !input.successCondition || !input.rationale) throw new DecisionValidationError("Decisão incompleta");
  const known = new Set(observations.map((o) => o.id)); if (!input.observationIds.length || input.observationIds.some((id) => !known.has(id))) throw new DecisionValidationError("A decisão deve referenciar observações atuais");
  if (input.action !== null) { const tool = catalog[input.action]; if (!tool) throw new DecisionValidationError(`Ação não autorizada: ${input.action}`); const parsed = tool.inputSchema.safeParse(input.arguments); if (!parsed.success) throw new DecisionValidationError(`Argumentos inválidos para ${input.action}: ${parsed.error.message}`); }
  return input;
}
