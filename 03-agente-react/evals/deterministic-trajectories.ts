import { mockModel } from "eve/evals";
import { createBudget, consume, checkBudget } from "../agent/lib/budget.js";
import { evaluateProgress } from "../agent/lib/progress.js";
export const trajectoryModel = mockModel(({ lastUserMessage }) => ({ text: `fixture:${lastUserMessage}` }));
export const trajectories = {
  directCompletion: () => ({ state: "completed", evidence: ["verified"] }),
  blockedPermanentError: () => ({ state: "blocked", pending: ["credential"] }),
  budgetExhausted: () => { const b = consume(createBudget({ maxIterations: 1 }), { cost: 0 }); return checkBudget(b); },
  noProgress: (observations: any[], executions: any[]) => evaluateProgress({ observations, executions }, { observations, executions }),
};
