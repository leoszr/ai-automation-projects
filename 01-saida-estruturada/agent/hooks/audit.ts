import { defineHook } from "eve/hooks";
import { writeAuditRecord } from "../lib/audit";

export default defineHook({
  events: {
    "*"(event, ctx) {
      const data = "data" in event && event.data && typeof event.data === "object" ? event.data as Record<string, unknown> : {};
      writeAuditRecord({
        id: event.meta.id,
        type: event.type,
        at: event.meta.at,
        contractVersion: "1.0",
        model: process.env.EVE_MODEL ?? "anthropic/claude-sonnet-5",
        attempt: typeof data.attempt === "number" ? data.attempt : 0,
        correlationId: typeof data.correlationId === "string" ? data.correlationId : ctx.session.id,
        latencyMs: typeof data.latencyMs === "number" ? data.latencyMs : undefined,
        codes: Array.isArray(data.codes) ? data.codes.filter((code): code is string => typeof code === "string").slice(0, 12) : undefined,
      });
    },
  },
});
