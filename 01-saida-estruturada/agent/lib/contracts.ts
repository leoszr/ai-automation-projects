import { z } from "zod";

export const CONTRACT_VERSION = "1.0" as const;

export const requestSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  correlationId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/),
  input: z.string().trim().min(1).max(4_000),
  locale: z.enum(["pt-BR", "en-US"]).default("pt-BR"),
  sensitiveFields: z.array(z.string().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/)).max(20).default([]),
}).strict();

const successSchema = z.object({
  status: z.literal("completed"),
  contractVersion: z.literal(CONTRACT_VERSION),
  correlationId: z.string(),
  answer: z.string().trim().min(1).max(2_000),
  confidence: z.number().min(0).max(1),
  citations: z.array(z.string().url()).max(5),
}).strict();

export const failureSchema = z.object({
  status: z.literal("failed"),
  contractVersion: z.literal(CONTRACT_VERSION),
  code: z.enum(["VALIDATION_EXHAUSTED", "NON_RETRYABLE", "INVALID_REQUEST"]),
  message: z.string().trim().min(1).max(300),
  correlationId: z.string(),
}).strict();

export const resultSchema = z.discriminatedUnion("status", [successSchema, failureSchema]);
export const validationIssueSchema = z.object({
  code: z.string().max(80),
  path: z.string().max(200),
  expected: z.string().max(160),
  message: z.string().max(240),
}).strict();

export type Request = z.infer<typeof requestSchema>;
export type Success = z.infer<typeof successSchema>;
export type Failure = z.infer<typeof failureSchema>;
export type Result = z.infer<typeof resultSchema>;
export type ValidationIssue = z.infer<typeof validationIssueSchema>;

export function diagnose(value: unknown): ValidationIssue[] {
  const parsed = resultSchema.safeParse(value);
  if (parsed.success) return [];
  return parsed.error.issues.slice(0, 12).map((issue) => ({
    code: issue.code,
    path: issue.path.length ? issue.path.join(".") : "$",
    expected: "expected" in issue ? String(issue.expected) : "valor compatível com o contrato",
    message: issue.message.replace(/[\r\n]/g, " ").slice(0, 240),
  }));
}

export function redact(value: unknown, sensitiveFields: readonly string[] = []): unknown {
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, sensitiveFields));
  if (!value || typeof value !== "object") return typeof value === "string" ? value.slice(0, 300) : value;
  const sensitive = new Set(["password", "token", "secret", "authorization", ...sensitiveFields]);
  return Object.fromEntries(Object.entries(value).slice(0, 40).map(([key, item]) => [
    key, sensitive.has(key.toLowerCase()) ? "[REDACTED]" : redact(item, sensitiveFields),
  ]));
}
