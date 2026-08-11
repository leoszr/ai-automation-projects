import { defineEval } from "eve/evals";

/** Smoke de integração: requer credencial do modelo configurado no alvo. */
export default defineEval({
  description: "O agente responde sem quebrar a sessão durável.",
  tags: ["smoke", "react"],
  async test(t) {
    await t.send("Resuma o objetivo desta sessão e indique o primeiro estado da máquina.");
    t.succeeded();
  },
});
