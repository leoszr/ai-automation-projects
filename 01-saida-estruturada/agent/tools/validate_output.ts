import { defineTool } from "eve/tools";
import { z } from "zod";
import { resultSchema } from "../lib/contracts";
import { attemptCount } from "../lib/state";
import { runWithValidation } from "../lib/retry-policy";
import { writeAuditRecord } from "../lib/audit";

export default defineTool({
  description: "Valida uma saída candidata contra o contrato versionado. Nunca publique a saída sem usar esta ferramenta.",
  inputSchema: z.object({
    request: z.object({
      contractVersion: z.literal("1.0"),
      correlationId: z.string().min(8).max(128),
      input: z.string().min(1).max(4_000),
      locale: z.enum(["pt-BR", "en-US"]),
      sensitiveFields: z.array(z.string()).max(20),
    }).strict(),
    candidate: z.unknown(),
  }).strict(),
  outputSchema: resultSchema,
  async execute({ request, candidate }) {
    return runWithValidation(request, async () => candidate, {
      maxAttempts: 1,
      state: { get: () => attemptCount.get(), update: (fn) => attemptCount.update(fn) },
      audit: (event) => writeAuditRecord({ id: `${request.correlationId}:${event.attempt}:${event.type}`, type: event.type, at: new Date().toISOString(), contractVersion: "1.0", model: process.env.EVE_MODEL ?? "anthropic/claude-sonnet-5", attempt: event.attempt, correlationId: event.correlationId, latencyMs: event.latencyMs, codes: event.codes }),
    });
  },
});
