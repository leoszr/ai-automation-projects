import { defineChannel, POST } from "eve/channels";
import { z } from "zod";
import { failureSchema, requestSchema } from "../lib/contracts";
import { runWithValidation } from "../lib/retry-policy";
import { httpGenerator } from "../lib/generator";
import { attemptCount } from "../lib/state";
import { writeAuditRecord } from "../lib/audit";

const bodySchema = z.object({ request: requestSchema, maxAttempts: z.number().int().min(1).max(3).optional() }).strict();

function invalidFailure(body: unknown) {
  const request = typeof body === "object" && body !== null && "request" in body ? (body as { request?: unknown }).request : undefined;
  const correlationId = typeof request === "object" && request !== null && "correlationId" in request && typeof (request as { correlationId: unknown }).correlationId === "string" ? String((request as { correlationId: string }).correlationId).slice(0, 128) : "request-unknown";
  return failureSchema.parse({ status: "failed", contractVersion: "1.0", code: "INVALID_REQUEST", message: "A entrada não atende ao contrato.", correlationId });
}

export default defineChannel({
  routes: [POST("/structured-output", async (request) => {
    let body: unknown;
    try { body = await request.json(); } catch { return Response.json(invalidFailure(undefined), { status: 400 }); }
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) return Response.json(invalidFailure(body), { status: 400 });
    const { request: input, maxAttempts } = parsed.data;
    try {
      const result = await runWithValidation(input, (requestInput, previous) => httpGenerator({ request: requestInput, previous }), {
        maxAttempts,
        state: { get: () => attemptCount.get(), update: (fn) => attemptCount.update(fn) },
        audit: (event) => writeAuditRecord({ id: `${input.correlationId}:${event.attempt}:${event.type}`, type: event.type, at: new Date().toISOString(), contractVersion: "1.0", model: process.env.EVE_MODEL ?? "anthropic/claude-sonnet-5", attempt: event.attempt, correlationId: event.correlationId, latencyMs: event.latencyMs, codes: event.codes }),
      });
      return Response.json(result, { status: result.status === "failed" ? 422 : 200 });
    } catch {
      return Response.json(failureSchema.parse({ status: "failed", contractVersion: "1.0", code: "NON_RETRYABLE", message: "A solicitação não pode ser processada.", correlationId: input.correlationId }), { status: 422 });
    }
  })],
});
