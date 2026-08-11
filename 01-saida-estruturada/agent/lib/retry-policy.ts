import type { Failure, Request, Result, ValidationIssue } from "./contracts";
import { diagnose, failureSchema, requestSchema, redact, resultSchema } from "./contracts";

export type AuditEvent = { type: string; attempt: number; correlationId: string; codes?: string[]; latencyMs?: number };
export type Audit = (event: AuditEvent) => void | Promise<void>;
export type DurableAttempts = { get(): Promise<number> | number; update(fn: (value: number) => number): Promise<void> | void };
export type Generate = (input: Request, previous: { payload: unknown; errors: ValidationIssue[] } | undefined) => Promise<unknown>;

export const DEFAULT_MAX_ATTEMPTS = 2;

export class NonRetryableGenerationError extends Error {
  readonly code = "NON_RETRYABLE" as const;
}

export async function runWithValidation(
  rawInput: unknown,
  generate: Generate,
  options: { maxAttempts?: number; audit?: Audit; state?: DurableAttempts; now?: () => number } = {},
): Promise<Result> {
  const now = options.now ?? Date.now;
  const correlationId = typeof rawInput === "object" && rawInput !== null && "correlationId" in rawInput
    ? String((rawInput as { correlationId: unknown }).correlationId) : "unknown";
  const request = requestSchema.safeParse(rawInput);
  if (!request.success) {
    const result: Failure = { status: "failed", contractVersion: "1.0", code: "INVALID_REQUEST", message: "A entrada não atende ao contrato.", correlationId };
    await options.audit?.({ type: "result.rejected", attempt: 0, correlationId, codes: ["INVALID_REQUEST"] });
    return failureSchema.parse(result);
  }
  const maxAttempts = Math.max(1, Math.min(3, options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS));
  let previous: { payload: unknown; errors: ValidationIssue[] } | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const started = now();
    await options.state?.update((value) => value + 1);
    await options.audit?.({ type: attempt === 1 ? "generation.started" : "generation.corrected", attempt, correlationId });
    let payload: unknown;
    try { payload = await generate(request.data, previous && { payload: redact(previous.payload, request.data.sensitiveFields), errors: previous.errors }); }
    catch (error) {
      if (error instanceof NonRetryableGenerationError) {
        const result: Failure = { status: "failed", contractVersion: "1.0", code: "NON_RETRYABLE", message: "A solicitação não pode ser processada.", correlationId: request.data.correlationId };
        await options.audit?.({ type: "result.non_retryable", attempt, correlationId });
        return failureSchema.parse(result);
      }
      payload = undefined;
    }
    const checked = resultSchema.safeParse(payload);
    if (checked.success && checked.data.correlationId === request.data.correlationId) {
      await options.audit?.({ type: "result.completed", attempt, correlationId, latencyMs: now() - started });
      return checked.data;
    }
    const errors = checked.success
      ? [{ code: "custom", path: "correlationId", expected: request.data.correlationId, message: "O correlationId deve corresponder à entrada." }]
      : diagnose(payload);
    await options.audit?.({ type: "result.rejected", attempt, correlationId, codes: errors.map((error) => error.code), latencyMs: now() - started });
    previous = { payload, errors };
  }
  const result: Failure = { status: "failed", contractVersion: "1.0", code: "VALIDATION_EXHAUSTED", message: "Não foi possível produzir uma resposta válida.", correlationId: request.data.correlationId };
  await options.audit?.({ type: "retry.exhausted", attempt: maxAttempts, correlationId });
  return failureSchema.parse(result);
}
