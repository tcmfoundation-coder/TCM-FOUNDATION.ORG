"use client";

import { Ellipsis, Loader2 } from "lucide-react";
import { Menu, MenuItem } from "../ui/menu";

export interface RowActionItem {
  label: string;
  onSelect: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
}

/**
 * The single trigger for a table row's actions. One three-dot button opens a
 * labeled dropdown instead of a row of bare icons, so destructive actions read
 * as words and the action cell stays quiet.
 */
export function RowActionsMenu({
  label,
  items,
  busy = false,
}: {
  /** Accessible name that identifies the row, e.g. `Actions for “Blog Post”`. */
  label: string;
  items: RowActionItem[];
  busy?: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <Menu
      label={busy ? `${label} — working` : label}
      portal
      widthClass="w-56"
      triggerDisabled={busy}
      triggerClassName="inline-flex size-9 shrink-0 items-center justify-center rounded-sm text-stone-500 transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-100 hover:text-stone-900 active:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:opacity-50 max-md:size-11"
      trigger={
        busy ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <Ellipsis aria-hidden="true" className="size-5" />
        )
      }
    >
      {items.map((item) => (
        <MenuItem
          key={item.label}
          tone={item.tone}
          disabled={item.disabled}
          onClick={item.onSelect}
        >
          {item.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
