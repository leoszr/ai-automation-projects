import { defineEval } from "eve/evals";

// Os cenários determinísticos completos estão em contract.test.ts. Este caso mantém
// a suíte Eve descoberta mesmo em CI sem credencial de modelo; o smoke contra o alvo
// real deve ser executado com AI_GATEWAY_API_KEY.
export default defineEval({
  description: "Contrato estruturado: smoke remoto requer credencial do modelo.",
  async test(t) {
    if (!process.env.AI_GATEWAY_API_KEY) {
      t.skip("Requer credencial externa do modelo; cenários puros rodam em npm run evals.");
      return;
    }
    await t.send(JSON.stringify({ contractVersion: "1.0", correlationId: "eve-smoke-12345678", input: "Responda brevemente.", locale: "pt-BR", sensitiveFields: [] }));
    t.succeeded();
  },
});
