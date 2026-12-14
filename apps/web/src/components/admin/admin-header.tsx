"use client";

import { type RefObject } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  LogOut,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  ShieldAlert,
  UserCircle,
} from "lucide-react";
import { signOut } from "./logout-button";
import { AdminQuickSearch } from "./admin-quick-search";
import { Button } from "../ui/button";
import { Breadcrumbs } from "../ui/breadcrumbs";
import { HeaderBar } from "../ui/header-bar";
import { Menu, MenuItem } from "../ui/menu";
import { findNavItemForPath } from "@/lib/admin-nav";
import { roleLabel, statusLabel } from "./status";
import { Avatar, initialsFromEmail } from "./avatar";
import { myAvatarUrl } from "@/lib/api/users";
import type { MyRoles } from "@/lib/api/roles";

export function AdminHeader({
  user,
  collapsed,
  navOpen,
  scroller,
  onOpenNav,
  onToggleCollapsed,
}: {
  user: MyRoles;
  collapsed: boolean;
  navOpen: boolean;
  /** The workspace content region — see the note on `.tcm-workspace-header`. */
  scroller?: RefObject<HTMLElement | null>;
  onOpenNav: () => void;
  onToggleCollapsed: () => void;
}) {
  const pathname = usePathname();

  const navItem = findNavItemForPath(pathname);
  // Falling back to "Dashboard" for an unknown path tells you you're somewhere
  // you aren't. Last segment, prettified, is at least derived from the truth.
  const pageTitle = navItem?.label ?? humanizeSegment(pathname);
  const breadcrumbItems = navItem
    ? [
        { label: "Admin", href: "/admin/dashboard" },
        ...navItem.breadcrumb.map((label) => ({ label })),
      ]
    : [{ label: "Admin" }];

  const initials = initialsFromEmail(user.email);

  return (
    <HeaderBar
      as="header"
      source={scroller}
      threshold={4}
      className="tcm-workspace-header flex h-16 shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 sm:gap-4 sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onOpenNav}
          aria-label="Open navigation"
          title="Open navigation"
          aria-expanded={navOpen}
          aria-controls="admin-nav"
          className="shrink-0 lg:hidden"
        >
          <MenuIcon aria-hidden="true" className="size-5" />
        </Button>
        {/* Desktop-only: the drawer has its own trigger, and collapsing a rail
            that isn't on screen would be a control with no effect. */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="max-lg:hidden shrink-0 lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden="true" className="size-5" />
          )}
        </Button>
        <div className="flex min-w-0 flex-col justify-center gap-0.5">
          <Breadcrumbs items={breadcrumbItems} singleLine />
          <h1 className="truncate font-display text-lg font-medium text-stone-900">{pageTitle}</h1>
        </div>
      </div>

      <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
        <AdminQuickSearch roles={user.roles} />
        <Menu
          label={`Account menu for ${user.email}`}
          widthClass="w-72"
          triggerClassName="flex size-11 items-center justify-center gap-1.5 rounded-sm px-2 transition-colors duration-(--motion-fast) hover:bg-stone-100 active:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 max-md:min-h-11"
          trigger={
            <>
              {/* The same picture the profile page manages, read fresh per
                  request rather than from the token, so uploading one shows up
                  on the next navigation instead of at the next sign-in. Until
                  there is one, the circle carries initials from the address
                  that identifies the account — a stock person icon reads as
                  "no account", which this one isn't. */}
              <Avatar
                initials={initials}
                src={myAvatarUrl(user.avatarMediaId)}
                size="md"
              />
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-stone-400" />
            </>
          }
          header={
            <div className="border-b border-stone-100 px-4 pb-3">
              <div className="flex items-center gap-3">
                <Avatar
                  initials={initials}
                  src={myAvatarUrl(user.avatarMediaId)}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-stone-900">{user.email}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-col gap-1.5">
                {user.roles.length === 0 && <p className="text-xs text-stone-500">No role assigned</p>}
                {user.roles.map((role) => (
                  <span key={role.role} className="text-xs text-stone-600">
                    {roleLabel(role.role)}
                    <span className="text-stone-400"> · {statusLabel(role.status)}</span>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-stone-500">
                {user.mfaEnabled ? (
                  <>
                    <ShieldCheck className="size-3.5 shrink-0 text-success" aria-hidden="true" />
                    Two-factor authentication on
                  </>
                ) : (
                  <>
                    <ShieldAlert className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
                    Two-factor authentication not set up
                  </>
                )}
              </div>
            </div>
          }
        >
          <MenuItem href="/admin/profile" icon={UserCircle}>
            My profile
          </MenuItem>
          <MenuItem icon={LogOut} tone="danger" onClick={() => void signOut()}>
            Log out
          </MenuItem>
        </Menu>
      </div>
    </HeaderBar>
  );
}

function humanizeSegment(pathname: string): string {
  const segment = pathname.split("/").filter(Boolean).pop() ?? "Admin";
  return segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 40);
}
