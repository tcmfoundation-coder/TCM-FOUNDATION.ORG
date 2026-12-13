import { Badge, type BadgeTone } from "../ui/badge";

/**
 * One vocabulary for every status the admin interface can show.
 *
 * Before this, five near-identical `STATUS_TONES` maps were copy-pasted across
 * the list and detail components, and each only ever chose between `neutral`
 * and `brand` — so "Rejected" and "In Review" looked the same, and "Closed"
 * looked the same as "Draft". Centralising them means a state reads the same
 * way wherever it appears, and the label is spelled for a human rather than
 * dumped from the Prisma enum.
 */
const STATUS_META: Record<string, { label: string; tone: BadgeTone }> = {
  // UserRoleStatus
  PENDING_MFA: { label: "Awaiting 2FA", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  REVOKED: { label: "Revoked", tone: "danger" },
  // User.status
  DEACTIVATED: { label: "Deactivated", tone: "neutral" },
  // CallForApplicationStatus
  DRAFT: { label: "Draft", tone: "neutral" },
  OPEN: { label: "Open", tone: "success" },
  CLOSED: { label: "Closed", tone: "neutral" },
  // ApplicationSubmissionReviewStatus + SupportRequestStatus
  NEW: { label: "New", tone: "brand" },
  IN_REVIEW: { label: "In review", tone: "brand" },
  IN_PROGRESS: { label: "In progress", tone: "brand" },
  RESOLVED: { label: "Resolved", tone: "success" },
  ACCEPTED: { label: "Accepted", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  // NewsletterSubscriberStatus
  SUBSCRIBED: { label: "Subscribed", tone: "success" },
  UNSUBSCRIBED: { label: "Unsubscribed", tone: "neutral" },
  // Publication toggles
  PUBLISHED: { label: "Published", tone: "success" },
  UNPUBLISHED: { label: "Draft", tone: "neutral" },
};

export function statusLabel(status: string): string {
  return STATUS_META[status]?.label ?? status.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export function statusTone(status: string): BadgeTone {
  return STATUS_META[status]?.tone ?? "neutral";
}

/**
 * `dot` is on by default: the pill should survive being read without colour,
 * and a dot plus a word is a second, redundant signal for the same state.
 */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge tone={statusTone(status)} dot>
      {label ?? statusLabel(status)}
    </Badge>
  );
}

export const ROLE_LABELS: Record<string, string> = {
  CONTENT_EDITOR: "Content Editor",
  ADMINISTRATOR: "Administrator",
  SUPER_ADMINISTRATOR: "Super Administrator",
};

export function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}
