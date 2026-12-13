import Link from "next/link";
import {
  ArrowRight,
  KeyRound,
  MailCheck,
  MailWarning,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { MyRoles } from "@/lib/api/roles";
import { ALL_NAV_ITEMS, hasAnyRole } from "@/lib/admin-nav";
import { buttonStyles } from "../ui/button";
import { RevealGroup } from "../ui/reveal";
import { StatusBadge, roleLabel } from "./status";
import { SectionHeading } from "./list-header";
import { AccessDenied } from "./access-denied";
import { DashboardAnalyticsSection } from "./dashboard-analytics";
import { Greeting, TodayDate } from "./greeting";

/**
 * Frequently used modules, listed by href only. The label and icon are read back
 * out of the navigation table, and each tile is shown or hidden by the same role
 * rule the sidebar applies — so a tile can never drift from the sidebar's wording
 * or point at a section the caller cannot open.
 */
const QUICK_ACCESS: { href: string; description: string }[] = [
  { href: "/admin/content/programs", description: "Set up a programme and publish it" },
  { href: "/admin/content/blog", description: "Draft or publish under Resources" },
  { href: "/admin/content/team", description: "Who appears on About" },
  { href: "/admin/media", description: "Images and files for other content" },
  { href: "/admin/applications", description: "Open calls and what came back" },
  { href: "/admin/support-requests", description: "Triage the Support Lab queue" },
  { href: "/admin/contact-submissions", description: "Messages from the contact form" },
  { href: "/admin/newsletter", description: "Who receives TCM updates" },
  { href: "/admin/users-roles", description: "Grant or revoke admin access" },
  { href: "/admin/settings", description: "Site details, navigation, footer" },
  { href: "/admin/audit-log", description: "Who changed what, and when" },
];

const NAV_BY_HREF = new Map(ALL_NAV_ITEMS.map((item) => [item.href, item]));

export function DashboardContent({ data }: { data: MyRoles }) {
  const pendingRoles = data.roles.filter((r) => r.status === "PENDING_MFA");
  const activeRoles = data.roles.filter((r) => r.status === "ACTIVE");
  const activeRoleNames = new Set(activeRoles.map((r) => r.role));
  const displayName = data.email.split("@")[0];

  // An authenticated account with no role grant at all (or only
  // expired/revoked ones) has nothing to do here — a real access-denied
  // response, not a dashboard shell with an empty roles list.
  if (data.roles.length === 0) {
    return <AccessDenied />;
  }

  const quickAccess = QUICK_ACCESS.flatMap((tile) => {
    const entry = NAV_BY_HREF.get(tile.href);
    // A tile whose route is not in the navigation table would be an
    // unlabelled guess about where it goes — drop it rather than invent a name.
    if (!entry || !hasAnyRole(activeRoleNames, entry.roles)) return [];
    return [{ ...tile, label: entry.label, icon: entry.icon }];
  });

  return (
    <div className="flex flex-col gap-8">
      <WelcomeCard
        displayName={displayName}
        roles={data.roles}
        pendingRoles={pendingRoles}
        mfaEnabled={data.mfaEnabled}
        emailVerified={Boolean(data.emailVerifiedAt)}
      />

      {quickAccess.length > 0 && (
        <div className="flex flex-col gap-3">
          <SectionHeading id="quick-access">Jump back in</SectionHeading>
          <RevealGroup
            as="ul"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          >
            {quickAccess.map((action) => (
              <li key={action.href}>
                <QuickAccessCard action={action} />
              </li>
            ))}
          </RevealGroup>
        </div>
      )}

      {activeRoles.length > 0 ? (
        <DashboardAnalyticsSection activeRoleNames={activeRoleNames} />
      ) : (
        <div className="flex items-start gap-3 rounded-sm border border-stone-200 bg-stone-50 p-4">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-stone-400" />
          <p className="text-sm leading-relaxed text-stone-800">
            None of your roles are active, so there is nothing to manage from here. A Super Administrator can activate
            or grant a role from Users &amp; Roles.
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * The sketch's greeting panel. Everything in it is read from the caller's own
 * session record — role grants, whether TOTP is enrolled, whether the address is
 * verified — because "your workspace is up to date" is only worth printing when
 * something checked it.
 */
function WelcomeCard({
  displayName,
  roles,
  pendingRoles,
  mfaEnabled,
  emailVerified,
}: {
  displayName: string;
  roles: MyRoles["roles"];
  pendingRoles: MyRoles["roles"];
  mfaEnabled: boolean;
  emailVerified: boolean;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-sm border border-stone-200 bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-medium text-stone-900">
            <Greeting name={displayName} />
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Here&apos;s what&apos;s happening across TCM Foundation.
          </p>
        </div>
        {/* Last in the row so the day name arriving after hydration cannot shift
            anything else on the line. */}
        <p className="shrink-0 text-xs text-stone-500">
          <TodayDate />
        </p>
      </div>

      {pendingRoles.length > 0 && (
        <div className="flex flex-col items-start gap-3 rounded-sm border border-warning/30 bg-warning/5 p-4 sm:flex-row sm:items-center">
          <ShieldAlert aria-hidden="true" className="size-5 shrink-0 text-warning" />
          <p className="flex-1 text-sm leading-relaxed text-stone-800">
            Finish two-factor authentication setup to activate your{" "}
            {pendingRoles.map((r) => roleLabel(r.role)).join(", ")}. Until then you can sign in but not edit content.
          </p>
          <Link
            href="/admin/mfa-setup"
            className={buttonStyles({ size: "sm", className: "w-fit shrink-0" })}
          >
            Set up now
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-stone-100 pt-4">
        {roles.map((role) => (
          <span key={role.role} className="inline-flex items-center gap-2 rounded-sm bg-stone-50 py-1 pl-3 pr-1.5">
            <span className="text-xs font-medium text-stone-800">{roleLabel(role.role)}</span>
            <StatusBadge status={role.status} />
          </span>
        ))}
        <StatusChip ok={mfaEnabled} icon={mfaEnabled ? ShieldCheck : KeyRound}>
          {mfaEnabled ? "Two-factor on" : "Two-factor not set up"}
        </StatusChip>
        <StatusChip ok={emailVerified} icon={emailVerified ? MailCheck : MailWarning}>
          {emailVerified ? "Email verified" : "Email not verified"}
        </StatusChip>
      </div>
    </section>
  );
}

function StatusChip({
  ok,
  icon: Icon,
  children,
}: {
  ok: boolean;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-xs font-medium ${
        ok ? "bg-success/10 text-success" : "bg-warning/10 text-warning"
      }`}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {children}
    </span>
  );
}

function QuickAccessCard({
  action,
}: {
  action: { href: string; label: string; description: string; icon: LucideIcon };
}) {
  const Icon = action.icon;
  return (
    <Link
      href={action.href}
      className="group flex h-full items-start gap-3 rounded-sm border border-stone-200 bg-white p-4 shadow-card transition-[border-color,background-color,box-shadow,transform] duration-(--motion-base) ease-soft hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-raised active:translate-y-0 active:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium text-stone-900">
          {action.label}
          <ArrowRight
            aria-hidden="true"
            className="size-3.5 text-stone-300 transition-transform duration-(--motion-base) group-hover:translate-x-0.5"
          />
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">{action.description}</span>
      </span>
    </Link>
  );
}
