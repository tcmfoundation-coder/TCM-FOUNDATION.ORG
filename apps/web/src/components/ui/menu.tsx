"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * The application's one dropdown/menu implementation.
 *
 * The admin account menu was hand-rolled in `admin-header.tsx`: it closed on Escape
 * and on an outside click, but a keyboard user could only Tab through it, which is
 * not how a menu behaves. This follows the ARIA menu pattern instead — the trigger
 * exposes `aria-haspopup="menu"`, the panel is `role="menu"`, its items are reachable
 * with the arrow keys, Home and End, and focus returns to the trigger on Escape — so a
 * new dropdown in the product joins one behaviour rather than starting a competing
 * implementation.
 *
 * Two deliberate limits:
 *
 * - Items are `tabindex="-1"` on purpose. In a menu, Tab belongs to the page: it
 *   closes the menu and moves on, while arrows move between items. Making every item
 *   a tab stop would lengthen the tab order of the whole workspace by the size of
 *   every menu in it.
 * - The panel is absolutely positioned against the trigger's own `relative` parent, so
 *   it must not be placed inside a clipped or scrolled container. Set `portal` for
 *   menus inside a table or another overflow-hidden wrapper: the panel then renders
 *   at the end of `<body>` with fixed coordinates taken from the trigger, and closes
 *   on scroll or resize rather than drifting away from its trigger.
 */
function menuItems(panel: HTMLElement | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
}

export function Menu({
  label,
  trigger,
  triggerClassName,
  header,
  children,
  align = "end",
  widthClass = "w-64",
  portal = false,
  triggerDisabled = false,
}: {
  /** Accessible name of the menu, announced from the trigger and the panel. */
  label: string;
  /** Content of the trigger button — the accessible name comes from `label`. */
  trigger: ReactNode;
  triggerClassName?: string;
  /** Non-interactive block above the items, e.g. the signed-in identity. */
  header?: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
  widthClass?: string;
  /** Render the panel in a fixed-position portal so overflow containers cannot clip it. */
  portal?: boolean;
  triggerDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [portalPosition, setPortalPosition] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const panelId = `${uid}-panel`;

  function positionPortal() {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const panelWidth = 232;
    const openUp = rect.bottom > window.innerHeight / 2;
    const horizontal =
      align === "end"
        ? { right: Math.max(8, window.innerWidth - rect.right) }
        : { left: Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - panelWidth - 8)) };
    setPortalPosition(
      openUp
        ? { bottom: window.innerHeight - rect.top + gap, ...horizontal }
        : { top: rect.bottom + gap, ...horizontal },
    );
  }

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open || !portal) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, portal]);

  // Focus the first item on open: reaching a menu by keyboard means the arrow keys
  // should already work on the next keystroke, not a second press to get inside it.
  useEffect(() => {
    if (!open) return;
    const first = menuItems(panelRef.current)[0];
    first?.focus();
  }, [open]);

  function onKeyDown(event: React.KeyboardEvent) {
    const list = menuItems(panelRef.current);
    if (list.length === 0) return;
    const current = list.indexOf(document.activeElement as HTMLElement);
    const move = (next: number) => {
      event.preventDefault();
      list[(next + list.length) % list.length]?.focus();
    };

    switch (event.key) {
      case "ArrowDown":
        move(current + 1);
        break;
      case "ArrowUp":
        move(current - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(list.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case "Tab":
        // Let the page keep the focus; a menu that traps Tab is a menu you cannot leave.
        // A portaled panel sits at the end of <body>, so hand focus back to the
        // trigger first and let the browser's default Tab move on from there.
        setOpen(false);
        if (portal) triggerRef.current?.focus();
        break;
    }
  }

  const panel = (
    <div
      ref={panelRef}
      id={panelId}
      role="menu"
      aria-labelledby={`${uid}-trigger`}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      // Activating anything inside a menu closes it; catching the click here keeps
      // every MenuItem from having to remember to do it itself.
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('[role="menuitem"]')) setOpen(false);
      }}
      style={portal ? (portalPosition ?? undefined) : undefined}
      className={
        portal
          ? `tcm-pop-in fixed z-[70] max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto ${widthClass} rounded-sm border border-stone-200 bg-white py-2 shadow-overlay`
          : `tcm-pop-in absolute ${
              align === "end" ? "right-0" : "left-0"
            } z-30 mt-2 ${widthClass} rounded-sm border border-stone-200 bg-white py-2 shadow-overlay`
      }
    >
      {header}
      <div className="flex flex-col gap-0.5 px-2 pt-1.5">{children}</div>
    </div>
  );

  return (
    <div className={portal ? "inline-flex" : "relative"}>
      <button
        ref={triggerRef}
        type="button"
        id={`${uid}-trigger`}
        disabled={triggerDisabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={label}
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          if (portal) positionPortal();
          setOpen(true);
        }}
        onKeyDown={(event) => {
          // Enter and Space activate the button itself. ArrowDown is the one key
          // that means "open it and put me inside".
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          if (!open && portal) positionPortal();
          setOpen(true);
        }}
        className={triggerClassName}
      >
        {trigger}
      </button>

      {open &&
        (portal ? (portalPosition ? createPortal(panel, document.body) : null) : panel)}
    </div>
  );
}

export function MenuItem({
  children,
  href,
  onClick,
  icon: Icon,
  tone = "default",
  external = false,
  description,
  disabled = false,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  tone?: "default" | "danger";
  /** For a menu item that has somewhere to go but is not a link (a sign-out). */
  description?: string;
  external?: boolean;
  disabled?: boolean;
}) {
  const classes = `flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-sm max-md:min-h-11 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-brand-700 ${
    tone === "danger"
      ? "text-error hover:bg-error/10"
      : "text-stone-700 hover:bg-stone-50 hover:text-stone-900"
  }`;

  const inner = (
    <>
      {Icon && <Icon aria-hidden="true" className={`size-4 shrink-0 ${tone === "danger" ? "" : "text-stone-400"}`} />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {description && <span className="shrink-0 text-xs text-stone-400">{description}</span>}
    </>
  );

  if (href) {
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" role="menuitem" tabIndex={-1} className={classes}>
        {inner}
      </a>
    ) : (
      <Link href={href} role="menuitem" tabIndex={-1} className={classes}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      onClick={onClick}
      className={`${classes} disabled:pointer-events-none disabled:opacity-50`}
    >
      {inner}
    </button>
  );
}
