"use client";

import { useEffect, useRef, useState } from "react";
import { AdminHeader } from "./admin-header";
import { AdminSidebar } from "./admin-sidebar";
import { AnchorScroll } from "../ui/anchor-scroll";
import { BackToTop } from "../ui/back-to-top";
import { RAIL_COLLAPSED_COOKIE, RAIL_COOKIE_MAX_AGE } from "@/lib/admin-rail";
import type { MyRoles } from "@/lib/api/roles";

// Desktop-only preference: an expanded or slim sidebar is a per-person working
// style, so it survives navigation and reloads. Deliberately not applied below
// `lg`, where the sidebar is a drawer that always shows full labels.
//
// The name lives in `lib/admin-rail` because the admin layout reads it too, and
// a Server Component cannot import a value out of this module. The layout renders
// the rail at the width the cookie names, which is why it is a cookie rather than
// localStorage: the first paint has to be right.
function writeRailPreference(collapsed: boolean) {
  // `path=/` so the next document request carries it back to the layout;
  // SameSite=Lax because nothing here needs it on a cross-site request.
  document.cookie = `${RAIL_COLLAPSED_COOKIE}=${collapsed ? "1" : "0"}; path=/; max-age=${RAIL_COOKIE_MAX_AGE}; samesite=lax`;
}

/**
 * The persistent admin frame: sidebar, header, scrolling content region.
 *
 * Both parts used to be rendered independently by the server layout, which left
 * the mobile navigation with nowhere to live except a floating action button
 * parked over the bottom-right of every table. Owning the drawer state here lets
 * the trigger sit in the header where it belongs, and lets Escape and focus
 * return work the way they do in the dialogs.
 *
 * The content region carries the page padding but no maximum width: the
 * workspace is meant to fill the screen, and the few surfaces that need a
 * reading measure (forms, prose) constrain themselves.
 */
export function AdminChrome({
  user,
  children,
  railCollapsed = false,
}: {
  user: MyRoles;
  children: React.ReactNode;
  railCollapsed?: boolean;
}) {
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(railCollapsed);
  // The content region is the workspace's only scroller, so the header's "content is
  // moving under me" state and the back-to-top control watch it rather than the
  // window, which never moves here.
  const mainRef = useRef<HTMLElement>(null);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    writeRailPreference(next);
  }

  useEffect(() => {
    if (!navOpen) return;
    const opener = document.activeElement;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setNavOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      // Give focus back to whatever opened the drawer, if it is still around.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [navOpen]);

  return (
    <div className="flex h-full min-h-0">
      <a
        href="#main-content"
        data-no-smooth=""
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-sm focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-brand-800 focus:shadow-raised focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-700"
      >
        Skip to main content
      </a>
      <AdminSidebar
        roles={user.roles}
        open={navOpen}
        collapsed={collapsed}
        onClose={() => setNavOpen(false)}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <AdminHeader
          user={user}
          collapsed={collapsed}
          navOpen={navOpen}
          scroller={mainRef}
          onOpenNav={() => setNavOpen(true)}
          onToggleCollapsed={toggleCollapsed}
        />
        {/* The region scrolls; the bar does not. `h-screen overflow-hidden` on the
            layout means this is the app's only scroller, so the native track sat at
            the edge of the workspace, below a fixed header, where it read as a
            decoration rather than the page scrollbar people expect. Wheel, trackpad,
            keyboard and the skip link all still move it, and hiding it returns 15px
            of width to the content. */}
        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="px-4 py-6 sm:px-6 lg:px-8">{children}</div>
        </main>
      </div>
      {/* Bottom-left, because the toast stack owns bottom-right. It only appears once
          the region has scrolled most of a viewport, so a short page never shows it. */}
      <BackToTop source={mainRef} align="left" />
      <AnchorScroll />
    </div>
  );
}
