"use client";

import { AUDIT_ACTION_LABELS, type AuditLog } from "@/lib/api/audit";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { DetailField } from "./detail-field";

interface AuditLogDetailProps {
  log: AuditLog;
  onClose: () => void;
}

function humanizeEnum(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * A scrollable JSON block has to be focusable: a keyboard or screen-reader user
 * with a payload taller than the box otherwise cannot reach the hidden lines.
 */
function JsonBlock({ label, value }: { label: string; value: unknown }) {
  return (
    <DetailField label={label}>
      <pre
        tabIndex={0}
        aria-label={`${label} — JSON payload, scrollable`}
        className="max-h-64 overflow-auto rounded-sm border border-stone-200 bg-stone-50 p-3 text-xs leading-relaxed text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700"
      >
        {JSON.stringify(value, null, 2)}
      </pre>
    </DetailField>
  );
}

export function AuditLogDetail({ log, onClose }: AuditLogDetailProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge tone="brand">{AUDIT_ACTION_LABELS[log.action] || log.action}</Badge>
        <span className="text-sm text-stone-600">{new Date(log.createdAt).toLocaleString()}</span>
      </div>

      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <DetailField label="Actor">{log.actor?.email || "System"}</DetailField>
        <DetailField label="Entity type">{humanizeEnum(log.entityType)}</DetailField>
        {log.entityId && (
          <DetailField label="Entity ID">
            <span className="break-all font-mono text-xs">{log.entityId}</span>
          </DetailField>
        )}
        {log.ipAddress && (
          <DetailField label="IP address">
            <span className="font-mono text-xs">{log.ipAddress}</span>
          </DetailField>
        )}
        {log.before && (
          <div className="sm:col-span-2">
            <JsonBlock label="Before" value={log.before} />
          </div>
        )}
        {log.after && (
          <div className="sm:col-span-2">
            <JsonBlock label="After" value={log.after} />
          </div>
        )}
      </dl>

      <div className="flex justify-end gap-3 border-t border-stone-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
