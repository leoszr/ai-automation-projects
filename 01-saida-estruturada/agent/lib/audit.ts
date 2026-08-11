export type AuditRecord = {
  id: string;
  type: string;
  at: string;
  contractVersion: "1.0";
  model: string;
  attempt: number;
  correlationId: string;
  latencyMs?: number;
  codes?: string[];
};

const seen = new Set<string>();
export type AuditSink = (record: AuditRecord) => void;
const defaultSink: AuditSink = (record) => console.error("audit", record);

export function writeAuditRecord(record: AuditRecord, sink: AuditSink = defaultSink): void {
  if (seen.has(record.id)) return;
  try { sink(record); } catch { return; }
  seen.add(record.id);
}
