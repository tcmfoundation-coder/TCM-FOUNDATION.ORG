import { AdminListSkeleton } from "@/components/ui/page-skeleton";

// Boundary for every privileged route in this group: the twelve content/list pages,
// media, users, audit log, settings. They all open with a header strip and a table or
// panel below it, so one shape covers them, and it carries the `shadow-card` the real
// containers have so the swap does not change the page's elevation.
export default function AdminPrivilegedLoading() {
  return <AdminListSkeleton />;
}
