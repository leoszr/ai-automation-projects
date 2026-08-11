export interface AuditEvent { event: "retrieve" | "select" | "verify"; tenantId: string; count?: number; latencyMs?: number; scores?: number[]; coverage?: number; }
export class AuditLog { readonly events: AuditEvent[] = []; record(event: AuditEvent) { this.events.push({ ...event }); } }
