import type { Request, ValidationIssue } from "./contracts";
import { redact } from "./contracts";
import { NonRetryableGenerationError } from "./retry-policy";

export type GeneratorInput = { request: Request; previous?: { payload: unknown; errors: ValidationIssue[] } };
export type Generator = (input: GeneratorInput, signal?: AbortSignal) => Promise<unknown>;
export function generatorTimeoutMs(): number { return Math.max(1_000, Math.min(30_000, Number(process.env.STRUCTURED_OUTPUT_GENERATOR_TIMEOUT_MS ?? 10_000))); }
export function buildGeneratorPayload({ request, previous }: GeneratorInput): unknown {
  return { request: redact(request, request.sensitiveFields), previous: previous ? { payload: redact(previous.payload, request.sensitiveFields), errors: previous.errors } : undefined };
}

// O adaptador mantém o provedor fora do contrato. O serviço continua testável com um
// Generator fake; em produção, o endpoint aponta para um gerador interno autenticado.
export const httpGenerator: Generator = async ({ request, previous }, signal) => {
  const url = process.env.STRUCTURED_OUTPUT_GENERATOR_URL;
  if (!url) throw new NonRetryableGenerationError("STRUCTURED_OUTPUT_GENERATOR_URL não configurada");
  let response: Response;
  const token = process.env.STRUCTURED_OUTPUT_GENERATOR_TOKEN;
  const timeout = AbortSignal.timeout(generatorTimeoutMs());
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    response = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(buildGeneratorPayload({ request, previous })), signal: requestSignal });
  } catch { throw new NonRetryableGenerationError("Falha ao acessar o gerador"); }
  if (!response.ok) throw new NonRetryableGenerationError("O gerador recusou a solicitação");
  try { return await response.json(); } catch { throw new NonRetryableGenerationError("O gerador retornou JSON inválido"); }
};
