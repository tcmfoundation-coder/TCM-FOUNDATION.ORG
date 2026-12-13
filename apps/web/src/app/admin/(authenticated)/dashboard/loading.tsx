import { AdminDashboardSkeleton } from "@/components/ui/page-skeleton";

// `/admin/dashboard` resolves `/roles/me` on the server before it can render, so a
// navigation to it genuinely waits. Without this boundary the workspace header and
// sidebar update their breadcrumb while the content region keeps showing whatever
// page was there a moment ago.
export default function AdminLoading() {
  return <AdminDashboardSkeleton />;
}
