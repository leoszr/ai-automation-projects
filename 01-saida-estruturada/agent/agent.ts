import { defineAgent } from "eve";
import { resultSchema } from "./lib/contracts";

export default defineAgent({
  model: "anthropic/claude-sonnet-5",
  outputSchema: resultSchema,
  limits: { maxInputTokensPerSession: 120_000, maxOutputTokensPerSession: 12_000 },
});
