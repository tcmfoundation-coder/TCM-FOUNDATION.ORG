"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /**
   * `md` suits a confirm step or a short form. `lg` is for the admin content
   * forms, which have a dozen fields and were previously crammed into the same
   * 28rem column as a two-button dialog.
   */
  size?: "md" | "lg" | "xl";
}

const WIDTHS = {
  md: "max-w-md",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
} as const;

// Built on the native <dialog> element rather than hand-rolled ARIA — it
// gives correct focus containment, Escape-to-close, and a ::backdrop for
// free in every modern browser.
export function Modal({ open, onClose, title, children, size = "md" }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // A static id would be shared by every dialog on the page — ContentList
  // keeps a create modal, an edit modal and two confirm dialogs mounted at
  // once, so all four were pointing aria-labelledby at the first one's title.
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby={titleId}
      // Browsers center a <dialog> shown via showModal() using their UA
      // stylesheet's `margin: auto` — but Tailwind's preflight resets
      // `margin: 0` on every element (including <dialog>), which silently
      // cancels that centering and leaves the dialog pinned to the
      // top-left of its `position: fixed` box. Centering explicitly here
      // (rather than fighting preflight) fixes every dialog in the app at
      // once, since they all render through this one component. The
      // max-height + overflow lets long forms scroll inside the dialog
      // instead of the dialog overflowing the viewport.
      className={`fixed top-1/2 left-1/2 w-[calc(100%-2rem)] ${WIDTHS[size]} -translate-x-1/2 -translate-y-1/2 max-h-[calc(100dvh-2rem)] sm:max-h-[88dvh] overflow-y-auto rounded-sm border border-stone-200 bg-white p-0 shadow-overlay`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-stone-200 bg-white px-5 py-4">
        <h2 id={titleId} className="font-display text-lg font-medium text-stone-900">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 shrink-0 rounded-sm p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-700"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="px-5 py-5">{children}</div>
    </dialog>
  );
}
