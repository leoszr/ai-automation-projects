import { createHash } from "node:crypto";
import type { Observation } from "./types.js";
const MAX = 4_000;
export function normalizeObservation(input: { source: Observation["source"]; content: string; observedAt?: string; untrusted?: boolean; reference?: string }): Observation {
  const content = input.content.trim(); if (content.length > MAX && !input.reference) throw new Error("Observação grande exige referência ao resultado original"); const clipped = content.length > MAX ? `${content.slice(0, MAX)}…` : content;
  const id = createHash("sha256").update(`${input.source}:${input.reference ?? ""}:${content}`).digest("hex").slice(0, 16);
  return { id, source: input.source, observedAt: input.observedAt ?? new Date().toISOString(), facts: [clipped], hypotheses: [], gaps: [], untrusted: input.source === "tool" || input.untrusted === true, originalReference: content.length > MAX ? input.reference ?? id : input.reference };
}
export function addHypothesis(o: Observation, hypothesis: string): Observation { return { ...o, hypotheses: [...o.hypotheses, hypothesis], facts: o.facts.filter((f) => f !== hypothesis) }; }
export function addGap(o: Observation, gap: string): Observation { return { ...o, gaps: [...o.gaps, gap] }; }
