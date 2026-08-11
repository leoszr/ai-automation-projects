import assert from "node:assert/strict";
import { NonRetryableGenerationError, runWithValidation } from "../agent/lib/retry-policy";
import { diagnose, requestSchema, resultSchema } from "../agent/lib/contracts";
import { writeAuditRecord } from "../agent/lib/audit";
import { buildGeneratorPayload, generatorTimeoutMs } from "../agent/lib/generator";

const input = { contractVersion: "1.0" as const, correlationId: "case-12345678", input: "responda", locale: "pt-BR" as const, sensitiveFields: [] };
const valid = { status: "completed" as const, contractVersion: "1.0" as const, correlationId: input.correlationId, answer: "ok", confidence: 0.9, citations: [] };

assert.equal(requestSchema.safeParse(input).success, true);
assert.equal(requestSchema.safeParse({ ...input, extra: true }).success, false);
assert.equal(requestSchema.safeParse({ ...input, input: "x".repeat(4_001) }).success, false);
assert.equal(requestSchema.safeParse({ ...input, locale: "fr-FR" }).success, false);
assert.equal(requestSchema.safeParse({ ...input, input: 42 }).success, false);
assert.equal(requestSchema.safeParse({ ...input, input: undefined }).success, false);
assert.equal(resultSchema.safeParse(valid).success, true);
assert.ok(diagnose({ status: "completed" }).some((issue) => issue.path === "contractVersion"));

let calls = 0;
const corrected = await runWithValidation(input, async (_request, previous) => {
  calls++;
  return previous ? valid : { ...valid, confidence: 4 };
}, { maxAttempts: 2 });
assert.equal(corrected.status, "completed");
assert.equal(calls, 2);

calls = 0;
const terminal = await runWithValidation(input, async () => { calls++; throw new NonRetryableGenerationError("blocked"); }, { maxAttempts: 3 });
assert.equal(terminal.status, "failed");
if (terminal.status === "failed") assert.equal(terminal.code, "NON_RETRYABLE");
assert.equal(calls, 1);

let durable = 0;
const audited: string[] = [];
await runWithValidation(input, async () => valid, {
  state: { get: () => durable, update: (fn) => { durable = fn(durable); } },
  audit: (event) => { audited.push(event.type); },
});
assert.equal(durable, 1);
assert.deepEqual(audited, ["generation.started", "result.completed"]);
assert.doesNotThrow(() => writeAuditRecord({ id: "sink-failure", type: "test", at: new Date().toISOString(), contractVersion: "1.0", model: "test", attempt: 1, correlationId: input.correlationId }, () => { throw new Error("sink down"); }));
const generatorPayload = buildGeneratorPayload({ request: { ...input, sensitiveFields: ["input"] }, previous: { payload: { token: "secret", input: "hidden" }, errors: [] } });
assert.equal((generatorPayload as { request: { input: string } }).request.input, "[REDACTED]");
assert.equal(generatorTimeoutMs() >= 1_000, true);

calls = 0;
const exhausted = await runWithValidation(input, async () => { calls++; return { nope: true }; }, { maxAttempts: 2 });
assert.equal(exhausted.status, "failed");
assert.equal(calls, 2);

calls = 0;
const invalid = await runWithValidation({ ...input, extra: true }, async () => { calls++; return valid; });
assert.equal(invalid.status, "failed");
assert.equal(invalid.code, "INVALID_REQUEST");
assert.equal(calls, 0);
console.log("contract evals: ok");
