"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { Modal } from "../ui/modal";
import { Button } from "../ui/button";

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "default";
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-5">
        {variant === "danger" ? (
          <div className="flex items-start gap-3 rounded-sm border border-error/25 bg-error/5 p-3.5">
            <AlertTriangle className="size-5 shrink-0 text-error" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-stone-800">{message}</p>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-stone-600">{message}</p>
        )}

        {/* Stacked and full-width on phones: two side-by-side buttons inside a
            28rem dialog that is itself only ~2rem narrower than the viewport
            left both under the 44px comfortable-target guidance. */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={loading}
            className="sm:min-w-28"
          >
            {loading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {loading ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
