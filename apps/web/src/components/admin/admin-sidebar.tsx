"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { NAV_GROUPS, hasAnyRole } from "@/lib/admin-nav";
import type { MyRoles } from "@/lib/api/roles";

type Tip = { label: string; top: number; left: number };

/**
 * On phones and tablets the whole aside slides in from the left over a dimming
 * overlay; from `lg` up it is a permanent column that can be slimmed to an icon
 * rail (`collapsed`). Escape and focus return are handled one level up in
 * AdminChrome, which owns the open state.
 *
 * Collapsing is genuinely narrower, not labels merely hidden: the rail is 5rem
 * wide instead of 16, and the freed width goes to the workspace. Because an
 * icon-only rail would otherwise hide what each stop is, the label returns in a
 * fixed-position flyout on hover *and* keyboard focus, measured from the rail's
 * own edge so it clears the sidebar instead of covering it. It is rendered as a
 * sibling of the aside rather than inside it — the drawer's `translate` makes the
 * aside a containing block, so a tooltip inside it would be clipped by the
 * nav's own scroll box.
 *
 * With the rail collapsed, the nav's scrollbar is hidden from `lg` up: a 15px
 * classic Windows scrollbar would take a fifth of a 5rem column and shift every
 * icon left of centre. The list still scrolls by wheel, trackpad and keyboard
 * focus, and the active item's own tint says where in the list you are.
 */
export function AdminSidebar({
  roles,
  open,
  collapsed,
  onClose,
}: {
  roles: MyRoles["roles"];
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const [tip, setTip] = useState<Tip | null>(null);
  const railRef = useRef<HTMLElement>(null);

  const activeRoleNames = new Set(roles.filter((r) => r.status === "ACTIVE").map((r) => r.role));

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasAnyRole(activeRoleNames, item.roles)),
  })).filter((group) => group.items.length > 0);

  function showTip(event: React.SyntheticEvent<HTMLElement>, label: string) {
    const rect = event.currentTarget.getBoundingClientRect();
    // Anchored to the rail's own edge, not the item's: the nav's scroll gutter and
    // horizontal padding sit inside the item, so `rect.right` lands short of the
    // sidebar and the flyout would lie on top of the icon it explains.
    const railRight = railRef.current?.getBoundingClientRect().right ?? rect.right;
    setTip({ label, top: Math.min(rect.top, window.innerHeight - 40), left: railRight + 8 });
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        ref={railRef}
        id="admin-nav"
        // `invisible` on the closed drawer is what keeps its 25 links out of the
        // tab order at phone widths; a bare `-translate-x-full` leaves them
        // focusable off-screen. `lg:visible` puts the rail back for desktop, and
        // visibility is in the transition list so the slide-out still plays.
        className={`fixed inset-y-0 left-0 z-50 flex h-full min-h-0 shrink-0 flex-col border-r border-stone-200 bg-white transition-[width,transform,visibility] duration-(--motion-base) ease-in-out motion-reduce:transition-none lg:visible lg:relative lg:z-auto lg:translate-x-0 lg:shadow-none ${
          collapsed ? "w-72 lg:w-20" : "w-72 lg:w-64"
        } ${open ? "translate-x-0 shadow-overlay" : "invisible -translate-x-full"}`}
      >
        {/* Sidebar header — the logo doubles as the dashboard link, so it is
            focusable and announces itself, unlike a plain image. */}
        <div
          className={`flex h-16 shrink-0 items-center justify-between gap-3 border-b border-stone-200 px-4 sm:px-5 ${
            collapsed ? "lg:justify-center lg:gap-0 lg:px-3" : ""
          }`}
        >
          <Link
            href="/admin/dashboard"
            onClick={onClose}
            className="flex min-h-11 items-center gap-2.5 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            aria-label="TCM Foundation admin dashboard"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- static
                brand SVG, no benefit from next/image's raster optimization */}
            <img src="/brand/tcm-logo-purple.svg" alt="" className="h-6 w-auto" aria-hidden="true" />
            <span className={`font-display text-sm font-medium text-stone-700 ${collapsed ? "lg:hidden" : ""}`}>
              Admin
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-sm text-stone-500 transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-100 hover:text-stone-900 active:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 max-md:size-11 lg:hidden"
            aria-label="Close navigation"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <nav
          className={`min-h-0 flex-1 overflow-y-auto px-3 py-5 ${
            collapsed ? "lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden" : ""
          }`}
          aria-label="Admin navigation"
          onScroll={() => setTip(null)}
        >
          <div className="flex flex-col gap-6">
            {visibleGroups.map((group, groupIndex) => (
              <section key={group.key}>
                {collapsed && groupIndex > 0 ? (
                  // The rail has no room for section captions, so the grouping
                  // survives as a rule instead of disappearing.
                  <hr aria-hidden="true" className="mx-2 mb-3 border-t border-stone-200" />
                ) : (
                  <h2
                    className={`px-3 pb-2 text-xs font-medium uppercase tracking-wide text-stone-500 ${
                      collapsed ? "lg:hidden" : ""
                    }`}
                  >
                    {group.label}
                  </h2>
                )}
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={onClose}
                          aria-current={isActive ? "page" : undefined}
                          onPointerEnter={collapsed ? (event) => showTip(event, item.label) : undefined}
                          onPointerLeave={collapsed ? () => setTip(null) : undefined}
                          onFocus={collapsed ? (event) => showTip(event, item.label) : undefined}
                          onBlur={collapsed ? () => setTip(null) : undefined}
                          className={`relative flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium no-underline transition-colors duration-(--motion-fast) ease-soft active:bg-stone-100 max-md:min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
                            collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : "lg:justify-start"
                          } ${
                            isActive
                              ? "bg-brand-50 text-brand-800 before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-brand-600 before:content-['']"
                              : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                          }`}
                        >
                          <Icon aria-hidden="true" className="size-4 shrink-0" />
                          <span className={`truncate ${collapsed ? "lg:sr-only" : ""}`}>{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </nav>

        <div
          className={`shrink-0 border-t border-stone-200 px-4 py-3 sm:px-5 ${
            collapsed ? "lg:px-3" : ""
          }`}
        >
          <p className={`text-xs text-stone-500 ${collapsed ? "lg:hidden" : ""}`}>TCM Foundation Admin</p>
          {/* The rail hides the wordmark, so the footer carries the brand mark
              alone — a person can still tell whose admin this is. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- static
              brand SVG, no benefit from next/image's raster optimization */}
          <img
            src="/brand/tcm-logo-purple.svg"
            alt=""
            aria-hidden="true"
            className={`mx-auto h-5 w-auto ${collapsed ? "lg:block" : "lg:hidden"}`}
          />
        </div>
      </aside>

      {collapsed && tip && (
        <span
          aria-hidden="true"
          style={{ top: tip.top, left: tip.left }}
          className="tcm-pop-in pointer-events-none fixed z-50 hidden rounded-sm border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 shadow-raised lg:block"
        >
          {tip.label}
        </span>
      )}
    </>
  );
}
