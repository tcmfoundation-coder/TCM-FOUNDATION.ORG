"use client";

import type { LucideIcon } from "lucide-react";
import { Button, type ButtonVariant } from "../ui/button";

/**
 * An icon-only control with a real accessible name.
 *
 * The admin tables used `title="Edit"` on a bare icon, which gives a tooltip on
 * hover and nothing to a keyboard, screen-reader or touch user — `title` is not
 * reliably announced by any of them. `label` here goes to `aria-label` and the
 * tooltip is kept only as a mouse convenience.
 */
export function RowAction({
  icon: Icon,
  label,
  onClick,
  variant = "ghost",
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
}) {
  return (
    <Button type="button" size="icon" variant={variant} onClick={onClick} disabled={disabled} title={label} aria-label={label}>
      <Icon aria-hidden="true" className="size-4" />
    </Button>
  );
}
