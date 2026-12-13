"use client";

import { useState } from "react";
import { Button } from "../ui/button";
import { Select } from "../ui/select";
import { type SupportRequest, type SupportRequestStatus } from "@/lib/api/support";
import { StatusBadge } from "./status";
import { DetailField } from "./detail-field";

interface SupportRequestDetailProps {
  request: SupportRequest;
  onUpdateStatus: (id: string, status: SupportRequestStatus) => Promise<void>;
  onAssignHandler: (id: string, handledById: string | null) => Promise<void>;
  onClose: () => void;
  loading: boolean;
}

const STATUS_OPTIONS: Array<{ value: SupportRequestStatus; label: string }> = [
  { value: "NEW", label: "New" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export function SupportRequestDetail({ request, onUpdateStatus, onAssignHandler, onClose, loading }: SupportRequestDetailProps) {
  const [newStatus, setNewStatus] = useState<SupportRequestStatus>(request.status);

  async function handleStatusChange() {
    if (newStatus !== request.status) {
      await onUpdateStatus(request.id, newStatus);
    }
  }

  async function handleUnassign() {
    await onAssignHandler(request.id, null);
  }

  const draft = newStatus !== request.status;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-2.5">
          <StatusBadge status={request.status} />
          {draft && (
            <span role="status" className="text-xs text-stone-500">
              Unsaved change
            </span>
          )}
        </div>
        <div className="flex items-end gap-2">
          <Select
            label="Move request to"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as SupportRequestStatus)}
            disabled={loading}
            options={STATUS_OPTIONS}
            className="min-w-40"
          />
          <Button onClick={handleStatusChange} disabled={loading || !draft} className="shrink-0">
            Update
          </Button>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <DetailField label="Service">{request.service.name}</DetailField>
        <DetailField label="Requester">
          <span className="block text-stone-900">{request.requesterName}</span>
          <span className="block text-sm text-stone-600">{request.requesterEmail}</span>
          {request.requesterPhone && <span className="block text-sm text-stone-600">{request.requesterPhone}</span>}
        </DetailField>
        <DetailField label="Assigned to" className="sm:col-span-2">
          {request.handledBy ? (
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-stone-900">{request.handledBy.email}</span>
              <Button variant="secondary" size="sm" onClick={handleUnassign} disabled={loading}>
                Unassign
              </Button>
            </span>
          ) : (
            <span className="text-sm text-stone-600">Nobody yet</span>
          )}
        </DetailField>
        <DetailField label="Message" className="sm:col-span-2">
          <span className="block whitespace-pre-wrap text-stone-900">{request.message}</span>
        </DetailField>
        <DetailField label="Created">{new Date(request.createdAt).toLocaleString()}</DetailField>
        <DetailField label="Last updated">{new Date(request.updatedAt).toLocaleString()}</DetailField>
      </dl>

      <div className="flex justify-end gap-3 border-t border-stone-200 pt-4">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
