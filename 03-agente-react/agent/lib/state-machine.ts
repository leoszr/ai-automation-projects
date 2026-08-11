import { defineState } from "eve/context";
import type { EventName, MachineSnapshot, StateName } from "./types.js";
import { terminalStates } from "./types.js";
import { createBudget } from "./budget.js";

export class InvalidTransitionError extends Error { readonly code = "INVALID_TRANSITION"; constructor(readonly from: StateName, readonly event: EventName) { super(`Transição inválida: ${from} + ${event}`); this.name = "InvalidTransitionError"; } }
const transitions: Record<StateName, Partial<Record<EventName, StateName>>> = {
  observing: { observation_recorded: "deciding", block: "blocked", budget_exhausted: "budget_exhausted" },
  deciding: { decision_made: "executing", complete: "completed", block: "blocked", budget_exhausted: "budget_exhausted" },
  executing: { execution_succeeded: "evaluating", execution_failed: "evaluating", block: "blocked", budget_exhausted: "budget_exhausted" },
  evaluating: { progress_evaluated: "observing", complete: "completed", block: "blocked", budget_exhausted: "budget_exhausted" },
  completed: {}, blocked: {}, budget_exhausted: {},
};
export function nextState(from: StateName, event: EventName): StateName { const next = transitions[from][event]; if (!next) throw new InvalidTransitionError(from, event); return next; }
export function validTransitions(state: StateName): EventName[] { return Object.keys(transitions[state]) as EventName[]; }
export function assertMachineInvariants(snapshot: MachineSnapshot): void {
  if (!terminalStates.has(snapshot.state) && validTransitions(snapshot.state).length === 0) throw new Error(`Estado sem saída: ${snapshot.state}`);
  if (snapshot.iteration < 0 || snapshot.budget.consumption.iterations < 0) throw new Error("Contadores não podem ser negativos");
}
export function assertTerminalSnapshot(snapshot: MachineSnapshot): void { if (!terminalStates.has(snapshot.state)) throw new Error("Snapshot ainda não é terminal"); if (!snapshot.terminal) throw new Error("Estado terminal exige resultado terminal"); if (snapshot.state === "completed" && snapshot.terminal.status !== "completed") throw new Error("completed exige status completed"); }
export function transition(snapshot: MachineSnapshot, event: EventName): MachineSnapshot { const next = { ...snapshot, state: nextState(snapshot.state, event) }; assertMachineInvariants(next); return next; }
export const machineState = defineState<MachineSnapshot>("react-agent.machine", () => ({ state: "observing", iteration: 0, budget: createBudget(), observations: [], decisions: [], executions: [], progress: [] }));
export function readPersistedMachine(): MachineSnapshot { return machineState.get(); }
export function persistMachine(snapshot: MachineSnapshot): MachineSnapshot { assertMachineInvariants(snapshot); machineState.update(() => snapshot); return snapshot; }
