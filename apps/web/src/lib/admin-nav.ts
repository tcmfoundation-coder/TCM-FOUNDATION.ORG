import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  FolderKanban,
  Newspaper,
  BookOpen,
  Sparkles,
  Briefcase,
  Users,
  Handshake,
  Share2,
  Quote,
  HelpCircle,
  ImageIcon,
  FileDown,
  ClipboardList,
  MessageSquare,
  MailPlus,
  Mail,
  Wrench,
  UserCog,
  Settings,
  ShieldCheck,
  UserCircle,
  BarChart3,
  KeyRound,
  ListChecks,
  ClipboardCheck,
} from "lucide-react";

export type NavGroupKey = "overview" | "content" | "operations" | "administration";

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Empty = visible to any authenticated user with at least one active role. */
  roles: string[];
  /** Breadcrumb trail shown in the header, e.g. ["Content", "Programs"]. */
  breadcrumb: string[];
}

const CONTENT_ROLES = ["CONTENT_EDITOR", "ADMINISTRATOR", "SUPER_ADMINISTRATOR"];
const MANAGEMENT_ROLES = ["ADMINISTRATOR", "SUPER_ADMINISTRATOR"];
const SUPER_ADMIN_ONLY = ["SUPER_ADMINISTRATOR"];

export const NAV_GROUPS: { key: NavGroupKey; label: string; items: AdminNavItem[] }[] = [
  {
    key: "overview",
    label: "Overview",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: [], breadcrumb: ["Dashboard"] },
    ],
  },
  {
    key: "content",
    label: "Content",
    items: [
      { href: "/admin/content/programs", label: "Programs", icon: FolderKanban, roles: CONTENT_ROLES, breadcrumb: ["Content", "Programs"] },
      { href: "/admin/content/blog", label: "Blog", icon: Newspaper, roles: CONTENT_ROLES, breadcrumb: ["Content", "Blog"] },
      { href: "/admin/content/articles", label: "Articles", icon: BookOpen, roles: CONTENT_ROLES, breadcrumb: ["Content", "Articles"] },
      { href: "/admin/content/spotlights", label: "Spotlights", icon: Sparkles, roles: CONTENT_ROLES, breadcrumb: ["Content", "Spotlights"] },
      { href: "/admin/content/opportunities", label: "Opportunities", icon: Briefcase, roles: CONTENT_ROLES, breadcrumb: ["Content", "Opportunities"] },
      { href: "/admin/content/team", label: "Team", icon: Users, roles: CONTENT_ROLES, breadcrumb: ["Content", "Team"] },
      { href: "/admin/content/partners", label: "Partners", icon: Handshake, roles: CONTENT_ROLES, breadcrumb: ["Content", "Partners"] },
      { href: "/admin/content/social-links", label: "Social Links", icon: Share2, roles: CONTENT_ROLES, breadcrumb: ["Content", "Social Links"] },
      { href: "/admin/content/testimonials", label: "Testimonials", icon: Quote, roles: CONTENT_ROLES, breadcrumb: ["Content", "Testimonials"] },
      { href: "/admin/content/faq", label: "FAQ", icon: HelpCircle, roles: CONTENT_ROLES, breadcrumb: ["Content", "FAQ"] },
      { href: "/admin/content/impact-stats", label: "Impact Stats", icon: BarChart3, roles: CONTENT_ROLES, breadcrumb: ["Content", "Impact Stats"] },
      { href: "/admin/content/downloads", label: "Downloadable Resources", icon: FileDown, roles: CONTENT_ROLES, breadcrumb: ["Content", "Downloadable Resources"] },
      { href: "/admin/media", label: "Media", icon: ImageIcon, roles: CONTENT_ROLES, breadcrumb: ["Content", "Media"] },
    ],
  },
  {
    key: "operations",
    label: "Operations",
    items: [
      { href: "/admin/applications", label: "Applications", icon: ClipboardList, roles: MANAGEMENT_ROLES, breadcrumb: ["Operations", "Applications"] },
      { href: "/admin/support-requests", label: "Support Requests", icon: MessageSquare, roles: MANAGEMENT_ROLES, breadcrumb: ["Operations", "Support Requests"] },
      { href: "/admin/support-services", label: "Support Services", icon: Wrench, roles: MANAGEMENT_ROLES, breadcrumb: ["Operations", "Support Services"] },
      { href: "/admin/contact-submissions", label: "Contact Submissions", icon: Mail, roles: MANAGEMENT_ROLES, breadcrumb: ["Operations", "Contact Submissions"] },
      { href: "/admin/newsletter", label: "Newsletter Subscribers", icon: MailPlus, roles: MANAGEMENT_ROLES, breadcrumb: ["Operations", "Newsletter Subscribers"] },
    ],
  },
  {
    key: "administration",
    label: "Administration",
    items: [
      { href: "/admin/users-roles", label: "Users & Roles", icon: UserCog, roles: MANAGEMENT_ROLES, breadcrumb: ["Administration", "Users & Roles"] },
      { href: "/admin/settings", label: "Settings", icon: Settings, roles: MANAGEMENT_ROLES, breadcrumb: ["Administration", "Settings"] },
      { href: "/admin/audit-log", label: "Audit Log", icon: ShieldCheck, roles: SUPER_ADMIN_ONLY, breadcrumb: ["Administration", "Audit Log"] },
    ],
  },
];

// Reachable from the header's profile dropdown, not the sidebar — kept out
// of NAV_GROUPS so it never renders as a sidebar link, but still included
// below so the header shows the right page title/breadcrumb there.
const EXTRA_PAGES: AdminNavItem[] = [
  { href: "/admin/profile", label: "My Profile", icon: UserCircle, roles: [], breadcrumb: ["My Profile"] },
  { href: "/admin/mfa-setup", label: "Two-Factor Setup", icon: KeyRound, roles: [], breadcrumb: ["Two-Factor Setup"] },
];

/**
 * Pages addressed by an id, so no literal href can match them. Without these the
 * header showed "Applications" while you were managing a campaign's fields, and
 * the sidebar highlighted the wrong row.
 */
const PATTERN_PAGES: { pattern: RegExp; item: AdminNavItem }[] = [
  {
    pattern: /^\/admin\/applications\/[^/]+\/fields$/,
    item: {
      href: "/admin/applications",
      label: "Application Form",
      icon: ListChecks,
      roles: MANAGEMENT_ROLES,
      breadcrumb: ["Operations", "Applications", "Form Fields"],
    },
  },
  {
    pattern: /^\/admin\/applications\/[^/]+\/submissions$/,
    item: {
      href: "/admin/applications",
      label: "Submissions",
      icon: ClipboardCheck,
      roles: MANAGEMENT_ROLES,
      breadcrumb: ["Operations", "Applications", "Submissions"],
    },
  },
];

export const ALL_NAV_ITEMS: AdminNavItem[] = [...NAV_GROUPS.flatMap((group) => group.items), ...EXTRA_PAGES];

/** Finds the nav item whose href is the longest prefix match for a pathname. */
export function findNavItemForPath(pathname: string): AdminNavItem | undefined {
  for (const { pattern, item } of PATTERN_PAGES) {
    if (pattern.test(pathname)) return item;
  }
  let best: AdminNavItem | undefined;
  for (const item of ALL_NAV_ITEMS) {
    const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
    if (matches && (!best || item.href.length > best.href.length)) {
      best = item;
    }
  }
  return best;
}

export function hasAnyRole(activeRoleNames: Set<string>, allowed: string[]): boolean {
  if (allowed.length === 0) return true;
  return allowed.some((role) => activeRoleNames.has(role));
}

/**
 * Whether a route is one the caller's active roles may open, judged by the nav
 * table's own role rules. Used where a component links out to a module it did not
 * build the link list for — a dashboard stat card, for instance, only becomes a
 * link if tapping it goes somewhere real.
 */
export function canOpenSection(activeRoleNames: Set<string>, href: string): boolean {
  const entry = ALL_NAV_ITEMS.find((item) => item.href === href);
  return entry ? hasAnyRole(activeRoleNames, entry.roles) : false;
}

export interface AdminSection {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The sidebar group it lives in, shown as a caption so the same words in two
   *  groups stay distinguishable ("Media" under Content, "Settings" under
   *  Administration). */
  group: string;
}

/**
 * Every destination the current roles may actually open, flattened for the
 * header's quick-jump. Derived from the same table the sidebar renders, so a
 * result can never point at a route the person is not allowed to use, and adding
 * a nav entry makes it searchable without a second list to maintain.
 */
export function sectionsForRoles(activeRoleNames: Set<string>): AdminSection[] {
  const sections: AdminSection[] = [
    ...NAV_GROUPS.flatMap((group) =>
      group.items
        .filter((item) => hasAnyRole(activeRoleNames, item.roles))
        .map((item) => ({ href: item.href, label: item.label, icon: item.icon, group: group.label })),
    ),
    // Reachable from the profile menu rather than the sidebar, but still real
    // destinations worth finding by name.
    ...EXTRA_PAGES.map((item) => ({ ...item, group: "Account" })),
  ];

  const seen = new Set<string>();
  return sections.filter((section) => {
    if (seen.has(section.href)) return false;
    seen.add(section.href);
    return true;
  });
}

