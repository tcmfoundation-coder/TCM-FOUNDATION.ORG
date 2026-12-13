"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { ErrorState } from "../ui/error-state";
import { StatusBadge } from "./status";
import { DetailField } from "./detail-field";
import { showToast } from "../ui/toast";
import {
  getApplicationSubmission,
  updateApplicationSubmissionStatus,
  type ApplicationSubmissionDetail as SubmissionDetail,
  type ApplicationSubmissionReviewStatus,
} from "@/lib/api/call-for-applications";
import { ApiError } from "@/lib/api-client";

const DECISIONS: Array<{ value: ApplicationSubmissionReviewStatus; label: string; danger?: boolean }> = [
  { value: "IN_REVIEW", label: "Mark in review" },
  { value: "ACCEPTED", label: "Accept" },
  { value: "REJECTED", label: "Reject", danger: true },
  { value: "NEW", label: "Move back to new" },
];

export function ApplicationSubmissionDetail({
  submissionId,
  onStatusUpdated,
  onClose,
}: {
  submissionId: string;
  onStatusUpdated: (id: string, reviewStatus: ApplicationSubmissionReviewStatus) => void;
  onClose: () => void;
}) {
  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<ApplicationSubmissionReviewStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const result = await getApplicationSubmission(submissionId);
        if (cancelled) return;
        setSubmission(result);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Failed to load submission.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [submissionId]);

  async function handleDecision(value: ApplicationSubmissionReviewStatus) {
    if (!submission || value === submission.reviewStatus || pendingDecision) return;
    setPendingDecision(value);
    setStatusError(null);
    try {
      const updated = await updateApplicationSubmissionStatus(submission.id, value);
      setSubmission({
        ...submission,
        reviewStatus: updated.reviewStatus,
        reviewedBy: updated.reviewedBy,
        reviewedById: updated.reviewedById,
      });
      onStatusUpdated(submission.id, updated.reviewStatus);
      showToast(`Application marked as ${updated.reviewStatus.toLowerCase().replace(/_/g, " ")}.`, "success");
    } catch (err) {
      setStatusError(
        err instanceof ApiError
          ? `Couldn’t record this decision: ${err.message}`
          : "Couldn’t record this decision. Please try again.",
      );
    } finally {
      setPendingDecision(null);
    }
  }

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
        <Loader2 aria-hidden="true" className="size-5 animate-spin" />
        Loading submission…
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div role="alert">
        <ErrorState title="Couldn't load submission" description={error ?? undefined} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <StatusBadge status={submission.reviewStatus} />
          {submission.reviewedBy && (
            <span className="text-xs text-stone-500">by {submission.reviewedBy.email}</span>
          )}
        </div>
        {/* One button per decision, rather than a dropdown plus a separate save:
            accept/reject is the whole point of this screen and it should take
            one action, not two. */}
        <div className="flex flex-wrap items-center gap-2">
          {DECISIONS.filter((decision) => decision.value !== submission.reviewStatus).map((decision) => (
            <Button
              key={decision.value}
              size="sm"
              variant={decision.danger ? "danger" : "secondary"}
              disabled={pendingDecision !== null}
              onClick={() => void handleDecision(decision.value)}
            >
              {pendingDecision === decision.value && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              {decision.label}
            </Button>
          ))}
        </div>
      </div>

      {statusError && (
        <p role="alert" className="text-sm text-error">
          {statusError}
        </p>
      )}

      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <DetailField label="Campaign">{submission.callForApplication.title}</DetailField>
        <DetailField label="Submitted">
          <span className="tabular-nums">{new Date(submission.submittedAt).toLocaleString()}</span>
        </DetailField>
        <DetailField label="Applicant" className="sm:col-span-2">
          <span className="block text-stone-900">{submission.applicantName}</span>
          <span className="block break-all text-sm text-stone-600">{submission.applicantEmail}</span>
        </DetailField>
        <DetailField label="Answers" className="sm:col-span-2">
          <dl className="flex flex-col gap-4 border-t border-stone-200 pt-4">
            {submission.answers.map((answer) => (
              <div key={answer.fieldId}>
                <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{answer.label}</dt>
                <dd className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-stone-900">
                  {Array.isArray(answer.value) ? answer.value.join(", ") || "—" : answer.value || "—"}
                </dd>
              </div>
            ))}
          </dl>
        </DetailField>
      </dl>

      <div className="flex justify-end gap-3 border-t border-stone-200 pt-4">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
