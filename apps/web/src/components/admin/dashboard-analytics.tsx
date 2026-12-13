"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Newspaper,
  Users,
  Image as ImageIcon,
  ClipboardList,
  MessageSquare,
  Mail,
  FileText,
  History,
  UserCog,
} from "lucide-react";
import { buttonStyles } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { RevealGroup } from "../ui/reveal";
import { ErrorState } from "../ui/error-state";
import { KpiCard } from "./kpi-card";
import { SectionHeading } from "./list-header";
import { TrendChart } from "./charts/trend-chart";
import { GrowthWave } from "./charts/growth-wave";
import { canOpenSection } from "@/lib/admin-nav";
import { getDashboardAnalytics, type DashboardAnalytics } from "@/lib/api/dashboard";
import { AUDIT_ACTION_LABELS } from "@/lib/api/audit";

// Single consolidated fetch replacing the previous up-to-9 sequential
// client-side requests (one per metric) plus a separate recent-activity
// fetch — see apps/api/src/modules/dashboard/dashboard.service.ts. Which
// sections render is driven entirely by which fields the response actually
// contains: the server already tailored that to the caller's active role,
// so there is no separate role check here to keep in sync with the backend.
//
// `activeRoleNames` decides only whether a stat card *links* to its module, using
// the same nav-table rule as the sidebar. The numbers come from the response, so
// a caller with fewer permissions simply receives fewer of them — the link check
// is there so a card never offers to take someone somewhere they would be
// refused at.
export function DashboardAnalyticsSection({ activeRoleNames }: { activeRoleNames: Set<string> }) {
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  async function loadAnalytics() {
    setLoading(true);
    setError(false);
    try {
      setData(await getDashboardAnalytics());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Same fetch-on-mount shape used throughout apps/admin (see
    // programs-list.tsx's loadPrograms/useEffect pair) — one request when
    // the section mounts, with its own loading/error state, not a value
    // this effect is reacting to.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch-on-mount, not a reactive cascade
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-8" aria-busy="true">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-sm border border-stone-200 bg-white p-4">
              <Skeleton className="size-9 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState title="Couldn't load dashboard analytics" onRetry={loadAnalytics} />;
  }

  const { overview, trends, recentActivity } = data;
  const awaitingSupport = overview.supportRequests?.new ?? 0;
  const awaitingSubmissions = overview.applicationSubmissions?.new ?? 0;

  return (
    <div className="flex flex-col gap-8">
      {(awaitingSupport > 0 || awaitingSubmissions > 0) && (
        <section
          aria-labelledby="needs-attention"
          className="flex flex-col gap-3 rounded-sm border border-brand-200 bg-brand-50/60 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ClipboardList aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
            <div className="flex flex-col">
              <h2 id="needs-attention" className="text-sm font-medium text-brand-900">
                Waiting on a reply
              </h2>
              <p className="text-xs leading-relaxed text-stone-700">
                {[
                  awaitingSupport > 0 && `${awaitingSupport} new support ${plural(awaitingSupport, "request")}`,
                  awaitingSubmissions > 0 &&
                    `${awaitingSubmissions} application ${plural(awaitingSubmissions, "submission")} to review`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap shrink-0 gap-2">
            {awaitingSupport > 0 && canOpenSection(activeRoleNames, "/admin/support-requests") && (
              <Link href="/admin/support-requests" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                Support requests
              </Link>
            )}
            {awaitingSubmissions > 0 && canOpenSection(activeRoleNames, "/admin/applications") && (
              <Link href="/admin/applications" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                Applications
              </Link>
            )}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SectionHeading id="overview">Overview</SectionHeading>
          <p className="text-xs text-stone-500">Counts as of {clockTime(data.generatedAt)}</p>
        </div>
        <RevealGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
          <KpiCard
            label="Programs"
            value={overview.programs.total}
            detail={`${overview.programs.published} published`}
            icon={FolderKanban}
            href={canOpenSection(activeRoleNames, "/admin/content/programs") ? "/admin/content/programs" : undefined}
          />
          <KpiCard label="Published Content" value={overview.publishedContent} icon={Newspaper} />
          <KpiCard
            label="Team Members"
            value={overview.teamMembers}
            icon={Users}
            href={canOpenSection(activeRoleNames, "/admin/content/team") ? "/admin/content/team" : undefined}
          />
          <KpiCard
            label="Media Files"
            value={overview.mediaFiles}
            icon={ImageIcon}
            href={canOpenSection(activeRoleNames, "/admin/media") ? "/admin/media" : undefined}
          />
          <KpiCard
            label="Open Applications"
            value={overview.openApplications}
            icon={ClipboardList}
            href={canOpenSection(activeRoleNames, "/admin/applications") ? "/admin/applications" : undefined}
          />
          {overview.applicationSubmissions && (
            <KpiCard
              label="Applications Received"
              value={overview.applicationSubmissions.total}
              detail={`${overview.applicationSubmissions.new} awaiting review`}
              icon={FileText}
              href={canOpenSection(activeRoleNames, "/admin/applications") ? "/admin/applications" : undefined}
            />
          )}
          {overview.supportRequests && (
            <KpiCard
              label="Support Requests"
              value={overview.supportRequests.total}
              detail={`${overview.supportRequests.new} new`}
              icon={MessageSquare}
              href={canOpenSection(activeRoleNames, "/admin/support-requests") ? "/admin/support-requests" : undefined}
            />
          )}
          {overview.newsletterSubscribers && (
            <KpiCard
              label="Newsletter Subscribers"
              value={overview.newsletterSubscribers.total}
              detail={`${overview.newsletterSubscribers.subscribed} subscribed`}
              icon={Mail}
              href={canOpenSection(activeRoleNames, "/admin/newsletter") ? "/admin/newsletter" : undefined}
            />
          )}
          {overview.contactSubmissions && (
            <KpiCard
              label="Contact Submissions"
              value={overview.contactSubmissions.total}
              icon={Mail}
              href={
                canOpenSection(activeRoleNames, "/admin/contact-submissions")
                  ? "/admin/contact-submissions"
                  : undefined
              }
            />
          )}
          {overview.auditLogEntries !== undefined && (
            <KpiCard
              label="Audit Log Entries"
              value={overview.auditLogEntries}
              icon={History}
              href={canOpenSection(activeRoleNames, "/admin/audit-log") ? "/admin/audit-log" : undefined}
            />
          )}
        </RevealGroup>
      </div>

      {overview.users && (
        <div className="flex flex-col gap-3">
          <SectionHeading id="accounts">Accounts</SectionHeading>
          <div className="rounded-sm border border-stone-200 bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div className="flex flex-col gap-1.5">
                <p className="font-display text-3xl font-medium leading-none tabular-nums text-stone-900">
                  {overview.users.total.toLocaleString()}
                  <span className="ml-2 font-sans text-sm font-normal text-stone-500">
                    total accounts
                  </span>
                </p>
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full bg-success" />
                    <span className="font-medium tabular-nums text-stone-800">
                      {overview.users.active.toLocaleString()}
                    </span>
                    Active
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full bg-stone-300" />
                    <span className="font-medium tabular-nums text-stone-800">
                      {overview.users.deactivated.toLocaleString()}
                    </span>
                    Deactivated
                  </span>
                </p>
              </div>
              {canOpenSection(activeRoleNames, "/admin/users-roles") && (
                <Link
                  href="/admin/users-roles"
                  className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-brand-700 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
                >
                  <UserCog aria-hidden="true" className="size-4" />
                  Manage users &amp; roles
                </Link>
              )}
            </div>
            <div className="mt-4">
              <GrowthWave
                label="Total accounts"
                total={overview.users.total}
                data={trends?.userGrowth ?? []}
              />
            </div>
          </div>
        </div>
      )}

      {trends && (
        <div className="flex flex-col gap-3">
          <SectionHeading id="trends">Trends (Last 30 Days)</SectionHeading>
          <RevealGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TrendChart label="User Growth" data={trends.userGrowth} />
            <TrendChart label="Applications Received" data={trends.applicationSubmissions} />
            <TrendChart label="Support Requests" data={trends.supportRequests} />
            <TrendChart label="Newsletter Growth" data={trends.newsletterGrowth} />
          </RevealGroup>
        </div>
      )}

      {recentActivity && (
        <div className="flex flex-col gap-3">
          {/* The API only includes this feed for a Super Administrator, which is
              exactly who may open the audit log — so the link needs no separate
              permission check to stay honest. */}
          <SectionHeading
            id="recent-activity"
            action={
              <Link
                href="/admin/audit-log"
                className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-brand-700 hover:text-brand-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
              >
                View all
              </Link>
            }
          >
            Recent Activity
          </SectionHeading>
          <div className="overflow-hidden rounded-sm border border-stone-200 bg-white shadow-card">
            {recentActivity.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                <History className="size-6 text-stone-300" aria-hidden="true" />
                <p className="text-sm text-stone-500">No recent activity to show yet.</p>
              </div>
            ) : (
              <ul className="flex flex-col divide-y divide-stone-100">
                {recentActivity.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors duration-(--motion-fast) ease-soft hover:bg-stone-50/70"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="text-sm text-stone-800">
                        <span className="font-medium">{AUDIT_ACTION_LABELS[log.action] ?? log.action}</span>
                        {" · "}
                        <span className="text-stone-500">{log.entityType}</span>
                      </span>
                      <span className="truncate text-xs text-stone-500">{log.actor?.email ?? "System"}</span>
                    </div>
                    <time
                      dateTime={log.createdAt}
                      className="shrink-0 text-xs tabular-nums text-stone-600"
                      title={new Date(log.createdAt).toLocaleString()}
                    >
                      {relativeTime(log.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}

function clockTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}
